const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const HealthPlan = require('../models/HealthPlan');
const HospitalOverride = require('../models/HospitalOverride');
const pricing = require('../services/pricingService');
const mlEngine = require('../services/mlEngineService');
const ai = require('../services/aiService');
const { protect } = require('../middleware/authMiddleware');
const { logAudit } = require('../utils/audit');
const { DATASET_META } = require('../data/navigatorData');

router.use(protect);

const CATEGORY_MAP = {
  Consultation: 'consultation',
  Diagnostics: 'diagnostic',
  Procedure: 'procedure',
  'Room & Stay': 'stay',
  'Medicines & Consumables': 'medicine',
  'Follow-up': 'followup',
  Other: 'other',
};

async function getOverrides() {
  try {
    const rows = await HospitalOverride.find({}).lean();
    return Object.fromEntries(rows.map((r) => [r.hospitalId, r]));
  } catch { return {}; }
}

function decorate(plan) {
  const obj = plan.toObject ? plan.toObject({ virtuals: true }) : plan;
  const now = Date.now();
  const reminders = (obj.reminders || []).map((r) => ({
    ...r,
    overdue: !r.done && new Date(r.date).getTime() < now,
    dueSoon: !r.done && new Date(r.date).getTime() >= now && new Date(r.date).getTime() - now < 7 * 24 * 3600 * 1000,
  }));
  return { ...obj, reminders, totals: obj.totals || { planned: 0, actual: 0, remaining: 0, done: 0, total: 0 } };
}

/* ------------------------------- LIST -------------------------------- */
router.get('/', async (req, res) => {
  const plans = await HealthPlan.find({ user: req.user._id }).sort({ createdAt: -1 });
  const decorated = plans.map(decorate);
  const active = decorated.filter((p) => p.status === 'active');
  const allReminders = decorated.flatMap((p) => (p.reminders || []).map((r) => ({ ...r, planId: p._id, planTitle: p.title })));
  const summary = {
    total: decorated.length,
    active: active.length,
    totalBudget: decorated.reduce((s, p) => s + (Number(p.budget) || 0), 0),
    totalPlanned: decorated.reduce((s, p) => s + (p.totals?.planned || 0), 0),
    totalActual: decorated.reduce((s, p) => s + (p.totals?.actual || 0), 0),
    upcomingReminders: allReminders.filter((r) => !r.done).sort((a, b) => new Date(a.date) - new Date(b.date)).slice(0, 8),
    overdueCount: allReminders.filter((r) => r.overdue).length,
  };
  res.json({ success: true, count: decorated.length, data: decorated, summary });
});

/* ------------------------------ CREATE ------------------------------- */
router.post('/', async (req, res) => {
  try {
    const { title, treatmentId, hospitalId, cityId, hospitalCategory, roomCategory = 'general', age, comorbidities, targetDate, budget, notes, generateFromEstimate = true } = req.body || {};
    const treatment = treatmentId ? pricing.meta().treatments.find((t) => t.id === treatmentId) : null;
    if (!treatment) return res.status(400).json({ success: false, message: 'A valid treatmentId is required' });

    const overrides = await getOverrides();
    const est = pricing.estimate({ treatmentId, hospitalId, cityId, hospitalCategory, roomCategory, age, comorbidities }, overrides);

    let items = [];
    let estimate = null;
    if (generateFromEstimate) {
      items = est.items.map((it) => ({
        label: it.label, category: CATEGORY_MAP[it.category] || 'other',
        plannedCost: it.amount, actualCost: 0, status: 'planned', note: it.detail || '',
      }));
      estimate = { low: est.range.low, mid: est.range.mid, high: est.range.high, confidence: est.confidence.score, roomCategory };
    }

    const reminders = [];
    if (targetDate) {
      const t = new Date(targetDate);
      const day = (offset) => new Date(t.getTime() + offset * 24 * 3600 * 1000);
      reminders.push({ text: `Book diagnostics / pre-procedure tests for ${treatment.name}`, date: day(-7) });
      reminders.push({ text: `${hospitalId ? est.facility?.name || 'Hospital' : 'Hospital'} visit for ${treatment.name}`, date: t });
      if (treatment.followUps > 0) {
        reminders.push({ text: `Follow-up consultation #1 after ${treatment.name}`, date: day(7) });
        if (treatment.followUps > 1) reminders.push({ text: `Follow-up consultation #2 (review)`, date: day(30) });
      }
    }

    const finalBudget = Number(budget) || est.range.mid;
    let budgetRiskSnapshot = undefined;
    try {
      const risk = mlEngine.assessBudgetRisk({ treatmentId, hospitalId, cityId, hospitalCategory, roomCategory, age, comorbidities, budget: finalBudget }, overrides);
      budgetRiskSnapshot = {
        budget: risk.budget,
        overrunProbability: risk.overrunProbability,
        typicalGap: risk.typicalGap,
        planningBuffer: risk.planningBuffer,
        p50: risk.quantiles.p50,
        p90: risk.quantiles.p90,
        capturedAt: new Date(),
      };
    } catch { /* ignore if risk fallback unavailable */ }

    const plan = await HealthPlan.create({
      user: req.user._id,
      title: title || `${treatment.name} plan`,
      treatmentId, treatmentName: treatment.name, specialty: treatment.specialty,
      hospitalId: hospitalId || '', hospitalName: est.facility?.name || '',
      city: est.facility?.city || est.input.city,
      targetDate: targetDate || undefined,
      budget: finalBudget,
      notes: notes || '',
      items, reminders, estimate, budgetRiskSnapshot,
    });
    logAudit(req, 'plan.created', 'plan', plan._id, { treatmentId, budget: plan.budget });
    res.status(201).json({ success: true, data: decorate(plan) });
  } catch (e) {
    res.status(e.status || 500).json({ success: false, message: e.message });
  }
});

/* ------------------------------- GET ONE ----------------------------- */
router.get('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid plan id' });
  const plan = await HealthPlan.findOne({ _id: req.params.id, user: req.user._id });
  if (!plan) return res.status(404).json({ success: false, message: 'Plan not found' });
  res.json({ success: true, data: decorate(plan) });
});

/* ------------------------------- UPDATE ------------------------------ */
router.patch('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid plan id' });
  const plan = await HealthPlan.findOne({ _id: req.params.id, user: req.user._id });
  if (!plan) return res.status(404).json({ success: false, message: 'Plan not found' });

  const allowed = ['title', 'targetDate', 'budget', 'notes', 'status', 'items', 'reminders'];
  for (const k of allowed) if (req.body[k] !== undefined) plan[k] = req.body[k];
  if (Array.isArray(plan.items)) {
    plan.items.forEach((it) => {
      if (it.status === 'done' && !it.doneAt) it.doneAt = new Date();
      if (it.status !== 'done') it.doneAt = undefined;
    });
  }
  await plan.save();
  logAudit(req, 'plan.updated', 'plan', plan._id, { fields: Object.keys(req.body || {}) });
  res.json({ success: true, data: decorate(plan) });
});

/* ------------------------------- DELETE ------------------------------ */
router.delete('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid plan id' });
  const plan = await HealthPlan.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!plan) return res.status(404).json({ success: false, message: 'Plan not found' });
  logAudit(req, 'plan.deleted', 'plan', req.params.id);
  res.json({ success: true, message: 'Plan deleted' });
});

/* --------------------- AI PERSONALIZED JOURNEY ---------------------- */
const JOURNEY_SYSTEM = `You are SehatSaarthi AI — a healthcare journey planner for patients in Tier-2/3 India.
Create a practical, personalised, step-by-step care journey for the given treatment plan.
Rules:
- Do NOT give a diagnosis or prescribe specific prescription medicines.
- Use simple language: pure English. Only if the plan's language hint explicitly asks for a specific other language, use that language's proper native script. NEVER use Hinglish (Roman-script Hindi mixed with English).
- Steps must be realistic for the Indian healthcare system: preparation & documents, diagnostics, consultation/admission, procedure/treatment, medicines & discharge, follow-up reviews, insurance/scheme (PM-JAY/Ayushman) & cost tracking.
- estCost values are indicative INR amounts; their sum should be close to the plan's estimated mid cost (within ±15%).
- startDay/endDay are day numbers relative to today (0 = today). Target date offset is given in the prompt.
- Return ONLY valid JSON:
{"summary": string (2-3 lines), "steps": [{"phase": string, "title": string, "detail": string (1-2 lines), "startDay": number, "endDay": number, "estCost": number, "tips": [string]}]} (5-8 steps)`;

router.post('/:id/journey', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid plan id' });
  const plan = await HealthPlan.findOne({ _id: req.params.id, user: req.user._id });
  if (!plan) return res.status(404).json({ success: false, message: 'Plan not found' });
  const { language = 'English' } = req.body || {};

  const targetOffset = plan.targetDate ? Math.round((new Date(plan.targetDate).getTime() - Date.now()) / (24 * 3600 * 1000)) : 7;
  const plannedTotal = plan.items.reduce((s, i) => s + (Number(i.plannedCost) || 0), 0);
  const prompt = `Plan: ${plan.title}
Treatment: ${plan.treatmentName || plan.treatmentId}
Hospital: ${plan.hospitalName || 'not selected'} (${plan.city || 'local'})
Estimated cost range: low ₹${plan.estimate?.low ?? 'N/A'}, mid ₹${plan.estimate?.mid ?? plannedTotal}, high ₹${plan.estimate?.high ?? 'N/A'}
Budget set by patient: ₹${plan.budget || plannedTotal}
Target date offset: ${targetOffset} days from today
Items: ${plan.items.map((i) => `${i.label} (₹${i.plannedCost}, ${i.status})`).join('; ') || 'none'}
Language hint: ${language}`;

  try {
    const { text, model } = await ai.generate({ prompt, system: JOURNEY_SYSTEM, json: true, temperature: 0.35, maxOutputTokens: 1800 });
    const parsed = ai.parseJson(text);
    if (!parsed || !Array.isArray(parsed.steps) || !parsed.steps.length) throw new Error('AI returned an invalid journey');
    plan.journey = parsed.steps.slice(0, 10).map((s) => ({
      phase: String(s.phase || ''), title: String(s.title || ''), detail: String(s.detail || ''),
      startDay: Number(s.startDay) || 0, endDay: Number(s.endDay) || Number(s.startDay) || 0,
      estCost: Math.max(0, Number(s.estCost) || 0),
      tips: Array.isArray(s.tips) ? s.tips.slice(0, 4).map(String) : [],
    }));
    plan.journeySummary = String(parsed.summary || '');
    plan.journeyGeneratedAt = new Date();
    await plan.save();
    logAudit(req, 'plan.journey.generated', 'plan', plan._id, { model });
    res.json({ success: true, data: decorate(plan), aiModel: model, disclaimer: DATASET_META.disclaimer });
  } catch (e) {
    res.status(502).json({ success: false, message: `AI journey planner unavailable: ${e.message}` });
  }
});

module.exports = router;
