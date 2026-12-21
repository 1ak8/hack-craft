const express = require('express');
const router = express.Router();
const User = require('../models/User');
const HealthPlan = require('../models/HealthPlan');
const HealthProfile = require('../models/HealthProfile');
const MedicalDocument = require('../models/MedicalDocument');
const ClaimCheck = require('../models/ClaimCheck');
const Booking = require('../models/Booking');
const EstimateLog = require('../models/EstimateLog');
const AuditLog = require('../models/AuditLog');
const HospitalOverride = require('../models/HospitalOverride');
const HospitalReview = require('../models/HospitalReview');
const pricing = require('../services/pricingService');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { logAudit } = require('../utils/audit');
const { hospitalById, TREATMENTS } = require('../data/navigatorData');

router.use(protect, authorize('admin'));

async function getOverrides() {
  const rows = await HospitalOverride.find({}).lean();
  return Object.fromEntries(rows.map((r) => [r.hospitalId, r]));
}

/* ----------------------------- OVERVIEW ------------------------------ */
router.get('/overview', async (req, res) => {
  try {
    const overrides = await getOverrides();
    const [
      patients, doctors, plans, bookings, documents, claims, estimates, audits, profilesWithConsent, planAgg, estimateAgg, topTreatments, topCities, claimAgg, bookingAgg,
    ] = await Promise.all([
      User.countDocuments({ role: 'patient' }),
      User.countDocuments({ role: 'doctor' }),
      HealthPlan.countDocuments({}),
      Booking.countDocuments({}),
      MedicalDocument.countDocuments({}),
      ClaimCheck.countDocuments({}),
      EstimateLog.countDocuments({}),
      AuditLog.countDocuments({}),
      HealthProfile.countDocuments({ 'consent.given': true }),
      HealthPlan.aggregate([{ $group: { _id: null, budget: { $sum: '$budget' } } }]),
      EstimateLog.aggregate([{ $group: { _id: null, avgMid: { $avg: '$mid' } } }]),
      EstimateLog.aggregate([
        { $group: { _id: '$treatmentId', name: { $first: '$treatmentName' }, group: { $first: '$group' }, count: { $sum: 1 }, avgMid: { $avg: '$mid' }, minMid: { $min: '$mid' }, maxMid: { $max: '$mid' } } },
        { $sort: { count: -1 } }, { $limit: 10 },
      ]),
      EstimateLog.aggregate([
        { $group: { _id: '$cityId', city: { $first: '$city' }, count: { $sum: 1 }, avgMid: { $avg: '$mid' } } },
        { $sort: { count: -1 } }, { $limit: 8 },
      ]),
      ClaimCheck.aggregate([{ $group: { _id: '$verdict', count: { $sum: 1 } } }]),
      Booking.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    ]);

    const allHospitals = pricing.listHospitals({}, overrides);
    const flagged = allHospitals.filter((h) => h.flagged);
    const recentClaims = await ClaimCheck.find({}).sort({ createdAt: -1 }).limit(8).lean();
    const recentAudits = await AuditLog.find({}).sort({ createdAt: -1 }).limit(12).lean();
    const recentEstimates = await EstimateLog.find({}).sort({ createdAt: -1 }).limit(10).lean();
    const model = pricing.loadModel();

    res.json({
      success: true,
      data: {
        counts: {
          patients, doctors, plans, bookings, documents, claims, estimates, audits, profilesWithConsent,
          hospitals: allHospitals.length, flaggedHospitals: flagged.length,
          totalBudgetTracked: Math.round(planAgg[0]?.budget || 0),
          avgEstimatedCost: Math.round(estimateAgg[0]?.avgMid || 0),
        },
        claimsByVerdict: Object.fromEntries(claimAgg.map((c) => [c._id, c.count])),
        bookingsByStatus: Object.fromEntries(bookingAgg.map((b) => [b._id, b.count])),
        topTreatments,
        topCities,
        flaggedHospitals: flagged,
        recentClaims,
        recentAudits,
        recentEstimates,
        mlModel: model ? { algorithm: model.algorithm, trainedAt: model.trainedAt, ...model.metrics } : null,
        dataset: pricing.meta().stats,
      },
    });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
});

/* ----------------------------- HOSPITALS ----------------------------- */
router.get('/hospitals', async (req, res) => {
  const overrides = await getOverrides();
  const rows = pricing.listHospitals(req.query, overrides);
  res.json({ success: true, count: rows.length, data: rows });
});

router.patch('/hospitals/:id', async (req, res) => {
  const base = hospitalById[req.params.id];
  if (!base) return res.status(404).json({ success: false, message: 'Hospital not found' });
  const { priceIndex, emergency, verified, flagged, flagReason, flagSeverity } = req.body || {};
  const update = { updatedBy: req.user._id, updatedByName: req.user.name };
  if (priceIndex !== undefined) {
    const v = Number(priceIndex);
    if (!Number.isFinite(v) || v < 0.05 || v > 3) return res.status(400).json({ success: false, message: 'priceIndex must be between 0.05 and 3.0' });
    update.priceIndex = Math.round(v * 100) / 100;
  }
  if (emergency !== undefined) update.emergency = !!emergency;
  if (verified !== undefined) update.verified = !!verified;
  if (flagged !== undefined) update.flagged = !!flagged;
  if (flagReason !== undefined) update.flagReason = String(flagReason).slice(0, 300);
  if (flagSeverity !== undefined) update.flagSeverity = ['low', 'medium', 'high', ''].includes(flagSeverity) ? flagSeverity : 'medium';
  if (update.flagged === false) { update.flagReason = ''; update.flagSeverity = ''; }

  const ov = await HospitalOverride.findOneAndUpdate({ hospitalId: req.params.id }, { $set: update }, { new: true, upsert: true });
  logAudit(req, 'admin.hospital.updated', 'hospital', req.params.id, update);
  const fresh = pricing.listHospitals({}, await getOverrides()).find((h) => h.id === req.params.id);
  res.json({ success: true, data: { override: ov, hospital: fresh } });
});

router.delete('/hospitals/:id/override', async (req, res) => {
  if (!hospitalById[req.params.id]) return res.status(404).json({ success: false, message: 'Hospital not found' });
  await HospitalOverride.findOneAndDelete({ hospitalId: req.params.id });
  logAudit(req, 'admin.hospital.override.removed', 'hospital', req.params.id);
  res.json({ success: true, message: 'Override removed — dataset defaults restored' });
});

/* ------------------------------ CLAIMS ------------------------------- */
router.get('/claims', async (req, res) => {
  const rows = await ClaimCheck.find({}).sort({ createdAt: -1 }).limit(60).lean();
  res.json({ success: true, count: rows.length, data: rows });
});

/* ------------------------------ AUDIT -------------------------------- */
router.get('/audit', async (req, res) => {
  const rows = await AuditLog.find({}).sort({ createdAt: -1 }).limit(80).lean();
  res.json({ success: true, count: rows.length, data: rows });
});

/* --------------------------- ESTIMATE LOGS --------------------------- */
router.get('/estimates', async (req, res) => {
  const rows = await EstimateLog.find({}).sort({ createdAt: -1 }).limit(80).lean();
  res.json({ success: true, count: rows.length, data: rows });
});

/* ------------------------- TREATMENT BENCHMARK ----------------------- */
router.get('/benchmark', async (req, res) => {
  const { treatmentId, roomCategory = 'general' } = req.query;
  const t = TREATMENTS.find((x) => x.id === treatmentId) || TREATMENTS[0];
  const overrides = await getOverrides();
  const hospitals = pricing.listHospitals({ treatmentId: t.id, roomCategory }, overrides);
  const rows = hospitals.map((h) => ({ id: h.id, name: h.name, city: h.city, category: h.category, categoryName: h.categoryName, estimate: h.estimate, priceIndex: h.priceIndex, flagged: h.flagged }));
  res.json({ success: true, treatment: { id: t.id, name: t.name, group: t.group }, data: rows });
});

/* -------------------- ML5: REVIEW INTEGRITY MODERATION --------------- */
router.get('/reviews', async (req, res) => {
  const { filter = 'flagged' } = req.query;
  const query = { status: { $ne: 'withdrawn' } };
  if (filter === 'flagged') query.queueStatus = 'flagged';
  else if (filter === 'appeals') query['appeal.status'] = 'pending';
  else if (filter === 'hidden') query.status = 'hidden';

  const rows = await HospitalReview.find(query).sort({ 'screening.anomalyScore': -1, createdAt: -1 }).limit(80).lean();
  res.json({ success: true, count: rows.length, data: rows });
});

router.patch('/reviews/:id/moderate', async (req, res) => {
  const { action, reason = '' } = req.body || {};
  const rev = await HospitalReview.findById(req.params.id);
  if (!rev) return res.status(404).json({ success: false, message: 'Review not found' });

  const cleanReason = String(reason || '').slice(0, 300);
  if (action === 'dismiss') {
    rev.queueStatus = 'dismissed';
    rev.status = 'published';
    rev.moderationHistory.push({ actorId: req.user._id, actorName: req.user.name || 'Admin', action: 'dismissed', reason: cleanReason || 'Flag dismissed after review' });
  } else if (action === 'hide') {
    rev.queueStatus = 'actioned';
    rev.status = 'hidden';
    rev.moderationHistory.push({ actorId: req.user._id, actorName: req.user.name || 'Admin', action: 'hidden', reason: cleanReason || 'Hidden under review integrity policy' });
  } else if (action === 'restore') {
    rev.queueStatus = 'dismissed';
    rev.status = 'published';
    if (rev.appeal?.status === 'pending') rev.appeal.status = 'approved';
    rev.moderationHistory.push({ actorId: req.user._id, actorName: req.user.name || 'Admin', action: 'restored', reason: cleanReason || 'Restored after moderation review' });
  } else if (action === 'appeal_reject') {
    rev.appeal.status = 'rejected';
    rev.queueStatus = 'actioned';
    rev.status = 'hidden';
    rev.moderationHistory.push({ actorId: req.user._id, actorName: req.user.name || 'Admin', action: 'appeal_rejected', reason: cleanReason || 'Appeal rejected' });
  } else {
    return res.status(400).json({ success: false, message: 'Invalid moderation action' });
  }

  await rev.save();
  logAudit(req, 'admin.review.moderated', 'hospital_review', rev._id, { action, hospitalId: rev.hospitalId, status: rev.status });
  res.json({ success: true, data: rev });
});

module.exports = router;
