const express = require('express');
const router = express.Router();
const HealthProfile = require('../models/HealthProfile');
const HealthPlan = require('../models/HealthPlan');
const MedicalDocument = require('../models/MedicalDocument');
const ClaimCheck = require('../models/ClaimCheck');
const Booking = require('../models/Booking');
const AuditLog = require('../models/AuditLog');
const { protect } = require('../middleware/authMiddleware');
const { logAudit } = require('../utils/audit');

router.use(protect);

const EDITABLE = ['fullName', 'age', 'gender', 'cityId', 'bloodGroup', 'conditions', 'allergies', 'medications', 'emergencyContact', 'abhaId'];

/* -------------------------------- GET -------------------------------- */
router.get('/', async (req, res) => {
  let profile = await HealthProfile.findOne({ user: req.user._id });
  if (!profile) {
    profile = await HealthProfile.create({ user: req.user._id, fullName: req.user.name || '', emergencyContact: req.user.phone || '' });
  }
  res.json({ success: true, data: profile });
});

/* ------------------------------- UPDATE ------------------------------ */
router.put('/', async (req, res) => {
  const body = req.body || {};
  let profile = await HealthProfile.findOne({ user: req.user._id });
  if (!profile) profile = new HealthProfile({ user: req.user._id, fullName: req.user.name || '' });

  const consent = body.consent;
  if (consent === true && !profile.consent?.given) {
    profile.consent = { given: true, givenAt: new Date(), purpose: 'Personalised healthcare navigation, cost estimates and reminders', version: 'v1' };
    logAudit(req, 'consent.given', 'profile', profile._id, { version: 'v1' });
  } else if (consent === false && profile.consent?.given) {
    profile.consent = { ...(profile.consent.toObject ? profile.consent.toObject() : profile.consent), given: false, revokedAt: new Date() };
    logAudit(req, 'consent.revoked', 'profile', profile._id);
  }

  for (const k of EDITABLE) {
    if (body[k] !== undefined) profile[k] = body[k];
  }
  if (profile.age !== undefined && profile.age !== null) profile.age = Math.max(0, Math.min(120, Number(profile.age) || 0));
  await profile.save();
  logAudit(req, 'profile.updated', 'profile', profile._id, { fields: Object.keys(body).filter((k) => k !== 'consent') });
  res.json({ success: true, data: profile });
});

/* ------------------------ DATA EXPORT (privacy) ---------------------- */
router.get('/export', async (req, res) => {
  const [profile, plans, documents, claims, bookings] = await Promise.all([
    HealthProfile.findOne({ user: req.user._id }).lean(),
    HealthPlan.find({ user: req.user._id }).lean(),
    MedicalDocument.find({ user: req.user._id }).lean(),
    ClaimCheck.find({ user: req.user._id }).lean(),
    Booking.find({ user: req.user._id }).lean(),
  ]);
  logAudit(req, 'data.exported', 'profile', req.user._id);
  res.setHeader('Content-Disposition', `attachment; filename="sehatsaarthi-my-data-${Date.now()}.json"`);
  res.json({
    exportedAt: new Date().toISOString(),
    account: { name: req.user.name, email: req.user.email, phone: req.user.phone, role: req.user.role, abhaId: req.user.abhaId || '' },
    profile, plans, documents, claims, bookings,
    note: 'This is a complete copy of the health-navigation data stored for your account.',
  });
});

/* --------------------- DELETE MY DATA (privacy) ---------------------- */
router.delete('/data', async (req, res) => {
  const uid = req.user._id;
  const [plans, docs, claims, bookings, profile] = await Promise.all([
    HealthPlan.deleteMany({ user: uid }),
    MedicalDocument.deleteMany({ user: uid }),
    ClaimCheck.deleteMany({ user: uid }),
    Booking.deleteMany({ user: uid }),
    HealthProfile.deleteOne({ user: uid }),
  ]);
  logAudit(req, 'data.deleted', 'profile', uid, { plans: plans.deletedCount, documents: docs.deletedCount, claims: claims.deletedCount, bookings: bookings.deletedCount });
  res.json({
    success: true,
    message: 'All your health-navigation data has been deleted. Your login account remains active.',
    deleted: { plans: plans.deletedCount, documents: docs.deletedCount, claims: claims.deletedCount, bookings: bookings.deletedCount, profile: profile.deletedCount },
  });
});

/* ----------------------------- MY AUDIT ------------------------------ */
router.get('/activity', async (req, res) => {
  const rows = await AuditLog.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(40).lean();
  res.json({ success: true, data: rows });
});

module.exports = router;
