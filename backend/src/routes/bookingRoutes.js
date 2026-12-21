const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const HospitalOverride = require('../models/HospitalOverride');
const DoctorOverride = require('../models/DoctorOverride');
const pricing = require('../services/pricingService');
const { protect } = require('../middleware/authMiddleware');
const { logAudit } = require('../utils/audit');
const { DOCTORS } = require('../data/navigatorData');

router.use(protect);

async function getHospitalOverrides() {
  try {
    const rows = await HospitalOverride.find({}).lean();
    return Object.fromEntries(rows.map((r) => [r.hospitalId, r]));
  } catch { return {}; }
}

async function getDoctorOverrides() {
  try {
    const rows = await DoctorOverride.find({}).lean();
    return Object.fromEntries(rows.map((r) => [r.doctorId, r]));
  } catch { return {}; }
}

function linkedDoctor(user) {
  const email = String(user.email || '').toLowerCase();
  return DOCTORS.find((d) => d.accountEmail && d.accountEmail.toLowerCase() === email)
    || DOCTORS.find((d) => d.name.toLowerCase() === String(user.name || '').toLowerCase())
    || null;
}

/* --------------------- DOCTOR PROFILE (navigator) -------------------- */
router.get('/doctor/profile', async (req, res) => {
  const base = linkedDoctor(req.user);
  if (!base) {
    return res.json({ success: true, data: { linked: false, name: req.user.name, email: req.user.email, specialization: req.user.specialization || '' } });
  }
  const [hOv, dOv] = await Promise.all([getHospitalOverrides(), getDoctorOverrides()]);
  const [doc] = pricing.mergeDoctorOverrides(pricing.listDoctors({ hospitalId: base.hospitalId }, hOv).filter((d) => d.id === base.id), dOv);
  res.json({ success: true, data: { linked: true, ...doc } });
});

router.put('/doctor/profile', async (req, res) => {
  const base = linkedDoctor(req.user);
  if (!base) return res.status(404).json({ success: false, message: 'Your account is not linked to a navigator doctor profile yet' });
  const { fee, days, slots, bio, teleconsult } = req.body || {};
  const update = {};
  if (fee !== undefined) update.fee = Math.max(0, Math.min(20000, Number(fee) || 0));
  if (days !== undefined) update.days = String(days).slice(0, 80);
  if (Array.isArray(slots)) update.slots = slots.map((s) => String(s).slice(0, 10)).filter(Boolean).slice(0, 10);
  if (bio !== undefined) update.bio = String(bio).slice(0, 600);
  if (teleconsult !== undefined) update.teleconsult = !!teleconsult;
  const ov = await DoctorOverride.findOneAndUpdate({ doctorId: base.id }, { $set: update }, { new: true, upsert: true });
  logAudit(req, 'doctor.profile.updated', 'doctor', base.id, update);
  res.json({ success: true, data: ov });
});

/* ------------------------------- LIST -------------------------------- */
router.get('/', async (req, res) => {
  if (req.user.role === 'doctor') {
    const base = linkedDoctor(req.user);
    const or = [{ doctorEmail: String(req.user.email || '').toLowerCase() }];
    if (base) or.push({ doctorId: base.id });
    else or.push({ doctorName: req.user.name });
    const rows = await Booking.find({ $or: or }).sort({ date: 1, createdAt: -1 }).lean();
    return res.json({ success: true, count: rows.length, data: rows, doctorId: base?.id || null });
  }
  if (req.user.role === 'admin') {
    const rows = await Booking.find({}).sort({ createdAt: -1 }).limit(100).lean();
    return res.json({ success: true, count: rows.length, data: rows });
  }
  const rows = await Booking.find({ user: req.user._id }).sort({ date: 1, createdAt: -1 }).lean();
  res.json({ success: true, count: rows.length, data: rows });
});

/* ------------------------------ CREATE ------------------------------- */
router.post('/', async (req, res) => {
  if (req.user.role !== 'patient') return res.status(403).json({ success: false, message: 'Only patients can book consultations' });
  try {
    const { doctorId, date, timeSlot, type = 'in_person', reason = '', patientName = '', patientPhone = '' } = req.body || {};
    if (!doctorId || !date || !timeSlot) return res.status(400).json({ success: false, message: 'doctorId, date and timeSlot are required' });

    const [hOv, dOv] = await Promise.all([getHospitalOverrides(), getDoctorOverrides()]);
    const doctor = pricing.mergeDoctorOverrides(pricing.listDoctors({}, hOv), dOv).find((d) => d.id === doctorId);
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' });
    if (doctor.hospitalFlagged) return res.status(400).json({ success: false, message: 'This facility is currently flagged by the administrator. Please choose another doctor.' });

    const slotOk = !doctor.slots?.length || doctor.slots.includes(timeSlot);
    if (!slotOk) return res.status(400).json({ success: false, message: 'Selected time slot is not available for this doctor' });

    const when = new Date(date);
    if (Number.isNaN(when.getTime())) return res.status(400).json({ success: false, message: 'Invalid date' });
    when.setHours(0, 0, 0, 0);
    const today = new Date(); today.setHours(0, 0, 0, 0);
    if (when < today) return res.status(400).json({ success: false, message: 'Please choose today or a future date' });

    const existing = await Booking.findOne({ user: req.user._id, doctorId, date: when, timeSlot, status: { $in: ['scheduled', 'confirmed'] } });
    if (existing) return res.status(409).json({ success: false, message: 'You already have a booking with this doctor for this slot' });

    const booking = await Booking.create({
      user: req.user._id, patientName: patientName || req.user.name, patientPhone: patientPhone || req.user.phone || '',
      doctorId: doctor.id, doctorName: doctor.name, specialty: doctor.specialty,
      doctorEmail: (doctor.accountEmail || '').toLowerCase(),
      hospitalId: doctor.hospitalId, hospitalName: doctor.hospitalName, hospitalCity: doctor.city,
      date: when, timeSlot, type: type === 'teleconsultation' ? 'teleconsultation' : 'in_person',
      reason: String(reason).slice(0, 500), fee: type === 'teleconsultation' ? Math.round(doctor.fee * 0.8) : doctor.fee,
    });

    const io = req.app.get('io');
    if (io) {
      io.to('doctor').emit('booking:new', { bookingId: booking._id, doctorName: doctor.name, date: booking.date, timeSlot });
      io.to('admin').emit('booking:new', { bookingId: booking._id, doctorName: doctor.name });
    }
    logAudit(req, 'booking.created', 'booking', booking._id, { doctorId: doctor.id, hospitalId: doctor.hospitalId });
    res.status(201).json({ success: true, data: booking });
  } catch (e) {
    res.status(e.status || 500).json({ success: false, message: e.message });
  }
});

/* ------------------------------ UPDATE ------------------------------- */
router.patch('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid booking id' });
  const booking = await Booking.findById(req.params.id);
  if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });

  const { status } = req.body || {};
  const allowed = ['confirmed', 'completed', 'cancelled'];
  if (!allowed.includes(status)) return res.status(400).json({ success: false, message: 'status must be confirmed, completed or cancelled' });

  if (req.user.role === 'patient') {
    if (String(booking.user) !== String(req.user._id)) return res.status(403).json({ success: false, message: 'Not your booking' });
    if (status !== 'cancelled') return res.status(403).json({ success: false, message: 'Patients can only cancel a booking' });
  } else if (req.user.role === 'doctor') {
    const base = linkedDoctor(req.user);
    const owns = (booking.doctorEmail && booking.doctorEmail === String(req.user.email || '').toLowerCase())
      || (base && booking.doctorId === base.id) || booking.doctorName === req.user.name;
    if (!owns) return res.status(403).json({ success: false, message: 'This booking is not assigned to you' });
  } else if (req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Not allowed' });
  }

  booking.status = status;
  await booking.save();
  const io = req.app.get('io');
  if (io) io.to('patient').emit('booking:updated', { bookingId: booking._id, status });
  logAudit(req, 'booking.updated', 'booking', booking._id, { status });
  res.json({ success: true, data: booking });
});

module.exports = router;
