const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const HospitalOverride = require('../models/HospitalOverride');
const DoctorOverride = require('../models/DoctorOverride');
const EstimateLog = require('../models/EstimateLog');
const ClaimCheck = require('../models/ClaimCheck');
const pricing = require('../services/pricingService');
const ai = require('../services/aiService');
const { logAudit } = require('../utils/audit');
const { TREATMENTS, TESTS, ROOM_CATEGORIES, CITIES, DATASET_META, DATA_SOURCES } = require('../data/navigatorData');

/* Optional auth: attaches req.user if a valid bearer token is present */
const optionalAuth = async (req, _res, next) => {
  try {
    const h = req.headers.authorization;
    if (h && h.startsWith('Bearer ')) {
      const decoded = jwt.verify(h.split(' ')[1], process.env.JWT_SECRET);
      req.user = await User.findById(decoded.id).select('-password');
    }
  } catch { /* ignore invalid token */ }
  next();
};

async function getOverrides() {
  try {
    const rows = await HospitalOverride.find({}).lean();
    return Object.fromEntries(rows.map((r) => [r.hospitalId, r]));
  } catch { return {}; }
}

/* ------------------------------- META -------------------------------- */
router.get('/meta', async (req, res) => {
  const overrides = await getOverrides();
  res.json({ success: true, data: { ...pricing.meta(), overrides: Object.keys(overrides).length } });
});

/* ----------------------------- HOSPITALS ----------------------------- */
router.get('/hospitals', async (req, res) => {
  const overrides = await getOverrides();
  const rows = pricing.listHospitals(req.query, overrides);
  res.json({ success: true, count: rows.length, data: rows, sources: DATA_SOURCES, disclaimer: DATASET_META.disclaimer });
});

async function getDoctorOverrides() {
  try {
    const rows = await DoctorOverride.find({}).lean();
    return Object.fromEntries(rows.map((r) => [r.doctorId, r]));
  } catch { return {}; }
}

router.get('/hospitals/:id', async (req, res) => {
  const overrides = await getOverrides();
  const base = pricing.listHospitals({}, overrides).find((h) => h.id === req.params.id);
  if (!base) return res.status(404).json({ success: false, message: 'Hospital not found' });
  const docs = pricing.mergeDoctorOverrides(pricing.listDoctors({ hospitalId: base.id }, overrides), await getDoctorOverrides());
  res.json({ success: true, data: { ...base, doctors: docs } });
});

router.get('/doctors', async (req, res) => {
  const overrides = await getOverrides();
  const rows = pricing.mergeDoctorOverrides(pricing.listDoctors(req.query, overrides), await getDoctorOverrides());
  res.json({ success: true, count: rows.length, data: rows });
});

/* ----------------------------- ESTIMATE ------------------------------ */
router.post('/estimate', optionalAuth, async (req, res) => {
  try {
    const overrides = await getOverrides();
    const result = pricing.estimate(req.body, overrides);
    EstimateLog.create({
      user: req.user?._id || null,
      treatmentId: result.input.treatmentId, treatmentName: result.input.treatmentName, group: result.input.group,
      cityId: result.input.cityId, city: result.input.city,
      hospitalCategory: result.input.hospitalCategory, hospitalId: result.input.hospitalId || '',
      roomCategory: result.input.roomCategory,
      low: result.range.low, mid: result.range.mid, high: result.range.high, confidence: result.confidence.score,
      source: 'estimate',
    }).catch(() => {});
    logAudit(req, 'estimate.created', 'estimate', result.input.treatmentId, { mid: result.range.mid, city: result.input.cityId });
    res.json({ success: true, data: result });
  } catch (e) {
    res.status(e.status || 500).json({ success: false, message: e.message });
  }
});

/* ------------------------------ COMPARE ------------------------------ */
router.post('/compare', async (req, res) => {
  try {
    const overrides = await getOverrides();
    const result = pricing.compare(req.body, overrides);
    logAudit(req, 'compare.generated', 'compare', result.treatment.id, { hospitals: req.body.hospitalIds?.length || 0 });
    res.json({ success: true, data: result });
  } catch (e) {
    res.status(e.status || 500).json({ success: false, message: e.message });
  }
});

/* --------------------------- ML PREDICTION --------------------------- */
router.post('/predict', optionalAuth, async (req, res) => {
  try {
    const overrides = await getOverrides();
    const result = pricing.predict(req.body, overrides);
    EstimateLog.create({
      user: req.user?._id || null,
      treatmentId: result.treatment.id, treatmentName: result.treatment.name,
      cityId: req.body.cityId || '', hospitalCategory: req.body.hospitalCategory || '', hospitalId: req.body.hospitalId || '',
      roomCategory: req.body.roomCategory || 'general',
      low: result.prediction.low, mid: result.prediction.mid, high: result.prediction.high,
      confidence: result.model.r2, source: 'predict',
    }).catch(() => {});
    res.json({ success: true, data: result });
  } catch (e) {
    res.status(e.status || 500).json({ success: false, message: e.message });
  }
});

/* ----------------------------- EMERGENCY ----------------------------- */
router.get('/emergency', async (req, res) => {
  const overrides = await getOverrides();
  const data = pricing.emergencyFacilities({
    lat: req.query.lat, lng: req.query.lng, cityId: req.query.cityId, limit: Number(req.query.limit) || 8,
  }, overrides);
  res.json({
    success: true, data,
    helplines: [
      { name: 'National Emergency (Ambulance / Police / Fire)', number: '112' },
      { name: 'Ambulance', number: '108' },
      { name: 'National Health Helpline', number: '104' },
      { name: 'Mental Health Helpline (Tele-MANAS)', number: '14416' },
      { name: 'Women Helpline', number: '1091' },
      { name: 'Child Helpline', number: '1098' },
    ],
  });
});

/* ------------------- REAL NEARBY FACILITIES (OSM) -------------------- */
const overpassCache = new Map();
router.get('/nearby-osm', async (req, res) => {
  const lat = Number(req.query.lat); const lng = Number(req.query.lng);
  const radius = Math.min(15000, Math.max(1000, Number(req.query.radius) || 5000));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return res.status(400).json({ success: false, message: 'lat and lng are required' });
  }
  const key = `${lat.toFixed(3)},${lng.toFixed(3)},${radius}`;
  const cached = overpassCache.get(key);
  if (cached && Date.now() - cached.time < 10 * 60 * 1000) {
    return res.json({ success: true, cached: true, data: cached.data });
  }
  try {
    const query = `[out:json][timeout:20];(nwr["amenity"~"^(hospital|clinic|doctors|pharmacy)$"](around:${radius},${lat},${lng}););out center tags 40;`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    const r = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`,
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (!r.ok) throw new Error(`Overpass HTTP ${r.status}`);
    const json = await r.json();
    const data = (json.elements || []).map((el) => {
      const tags = el.tags || {};
      const elLat = el.lat ?? el.center?.lat; const elLng = el.lon ?? el.center?.lon;
      if (!tags.name || elLat == null) return null;
      const addr = [tags['addr:housenumber'], tags['addr:street'], tags['addr:city']].filter(Boolean).join(', ');
      return {
        id: `osm-${el.type}-${el.id}`,
        name: tags.name,
        kind: tags.amenity,
        lat: elLat, lng: elLng,
        address: addr || tags['addr:full'] || '',
        phone: tags.phone || tags['contact:phone'] || '',
        website: tags.website || tags['contact:website'] || '',
        emergency: tags.emergency === 'yes' || !!tags['emergency:phone'] || tags.amenity === 'hospital',
        openingHours: tags.opening_hours || '',
        distanceKm: pricing.haversineKm(lat, lng, elLat, elLng),
        source: 'OpenStreetMap',
      };
    }).filter(Boolean).sort((a, b) => a.distanceKm - b.distanceKm);
    const payload = { elements: data, radiusMeters: radius, attribution: '© OpenStreetMap contributors (Overpass API)' };
    overpassCache.set(key, { time: Date.now(), data: payload });
    res.json({ success: true, cached: false, data: payload });
  } catch (e) {
    res.status(502).json({ success: false, message: `OpenStreetMap unavailable: ${e.message}` });
  }
});

/* ---------------------- AI ASSISTANT: TRIAGE ------------------------- */
const SYMPTOM_RULES = [
  { specialty: 'Cardiology', kw: ['chest pain', 'seene', 'chhati', 'heart', 'dil', 'palpitation', 'dhakdhak', 'blood pressure', 'bp high', 'heart attack'] },
  { specialty: 'Neurology', kw: ['headache', 'sar dard', 'seizure', 'fits', 'mirgi', 'stroke', 'paralysis', 'lakwa', 'numbness', 'tingling', 'memory loss', 'chakkar', 'dizzy'] },
  { specialty: 'Orthopedics', kw: ['knee', 'ghutna', 'fracture', 'haddi', 'bone', 'joint', 'back pain', 'kamar', 'shoulder', 'sprain', 'moch', 'hip'] },
  { specialty: 'Ophthalmology', kw: ['eye', 'aankh', 'vision', 'cataract', 'motiyabind', 'blurred', 'dhoondhla'] },
  { specialty: 'ENT', kw: ['ear', 'kaan', 'nose', 'naak', 'throat', 'gala', 'tonsil', 'sinus', 'hearing', 'sunai'] },
  { specialty: 'Obstetrics & Gynecology', kw: ['pregnan', 'garbh', 'period', 'menses', 'mahavari', 'delivery', 'prasav', 'pregnancy', 'prenatal', 'antenatal'] },
  { specialty: 'Pediatrics', kw: ['child', 'baccha', 'baby', 'shishu', 'infant', 'newborn', 'vaccin', 'tika'] },
  { specialty: 'Dentistry', kw: ['tooth', 'dant', 'gum', 'masuda', 'cavity', 'dental'] },
  { specialty: 'Urology', kw: ['urine', 'peshab', 'kidney stone', 'pathri', 'prostate', 'burning urination'] },
  { specialty: 'Nephrology', kw: ['dialysis', 'kidney failure', 'creatinine', 'renal'] },
  { specialty: 'Oncology', kw: ['cancer', 'tumor', 'gland', 'chemo', 'lump', 'gaanth'] },
  { specialty: 'Endocrinology', kw: ['diabetes', 'sugar', 'thyroid', 'madhumeh'] },
  { specialty: 'Dermatology', kw: ['skin', 'khujli', 'rash', 'itching', 'acne', 'daane'] },
  { specialty: 'Pulmonology', kw: ['asthma', 'saans', 'breathing', 'cough', 'khansi', 'tb', 'pulmonary'] },
  { specialty: 'General Surgery', kw: ['appendix', 'hernia', 'piles', 'bawasir', 'gallbladder', 'lump', 'abscess'] },
  { specialty: 'General Physician', kw: ['fever', 'bukhar', 'cold', 'zukam', 'weakness', 'kamzori', 'vomit', 'ulti', 'loose motion', 'dast', 'dengue', 'malaria', 'typhoid', 'infection'] },
];

function ruleTriage(text) {
  const lower = String(text || '').toLowerCase();
  let best = { specialty: 'General Physician', hits: 0 };
  for (const r of SYMPTOM_RULES) {
    const hits = r.kw.filter((k) => lower.includes(k)).length;
    if (hits > best.hits) best = { specialty: r.specialty, hits };
  }
  const emergencyKw = ['chest pain', 'seene me dard', 'heart attack', 'stroke', 'lakwa', 'unconscious', 'behosh', 'breathless', 'saans nahi', 'saans lene me', 'bleeding', 'khoon', 'seizure', 'fits', 'poison', 'zeher', 'suicide'];
  const urgentKw = ['high fever', 'tez bukhar', 'fracture', 'haddi', 'vomiting blood', 'pregnan', 'labour', 'labor', 'baby', 'infant', 'newborn'];
  const urgency = emergencyKw.some((k) => lower.includes(k)) ? 'emergency' : urgentKw.some((k) => lower.includes(k)) ? 'urgent' : 'routine';
  return { specialty: best.specialty, urgency, matched: best.hits };
}

const TRIAGE_SYSTEM = `You are SehatSaarthi AI — a careful healthcare NAVIGATOR for patients in Tier-2/3 India.
Your job is NOT to diagnose. You help the patient understand WHICH medical specialty to consult, how urgent it is, and what to do next.
Rules:
- NEVER give a definitive diagnosis or prescribe medicines. Say "this is not a diagnosis" style caveat in the requested language.
- Recommend ONE most relevant specialty from this exact list only: ${pricing.meta().specialties.join(', ')}.
- urgency must be one of: "emergency" | "urgent" | "routine" | "self_care".
- If symptoms suggest a medical emergency (chest pain, stroke signs, breathing difficulty, heavy bleeding, unconsciousness, fits, poisoning), urgency MUST be "emergency" and recommendedAction must tell them to call 108 / go to nearest emergency hospital immediately.
- Always reply in pure English. Only if an output language is explicitly specified in the request (other than English or auto), reply in that language using its proper native script (e.g. Hindi in Devanagari). NEVER reply in Hinglish (Roman-script Hindi mixed with English), even if the patient writes in Hinglish.
- suggestedTests: choose 0–4 test names from this list only: ${TESTS.map((t) => t.name).join(', ')}.
- Return ONLY valid JSON with keys:
{"specialty": string, "specialtyConfidence": number 0-1, "urgency": string, "summary": string (2-3 lines, simple language),
 "possibleAreas": [string] (general body systems/areas to discuss with doctor, NOT a diagnosis), "suggestedTests": [string],
 "questionsToAsk": [string] (2-4), "redFlags": [string] (symptoms that mean go to hospital now),
 "recommendedAction": string, "disclaimer": string}`;

router.post('/assistant/triage', optionalAuth, async (req, res) => {
  const { message, language = 'auto', age, gender } = req.body || {};
  if (!message || String(message).trim().length < 3) {
    return res.status(400).json({ success: false, message: 'Please describe your symptoms' });
  }
  const fallback = ruleTriage(message);
  const base = {
    specialty: fallback.specialty,
    specialtyConfidence: fallback.matched ? Math.min(0.85, 0.5 + fallback.matched * 0.12) : 0.45,
    urgency: fallback.urgency,
    summary: 'Based on the symptoms you described, consulting this specialist is a good next step. This is not a diagnosis.',
    possibleAreas: [],
    suggestedTests: [],
    questionsToAsk: ['How many days have you had these symptoms?', 'Is there any past illness, or any medicine you are currently taking?'],
    redFlags: ['Difficulty in breathing', 'Severe chest pain', 'Unconsciousness or heavy bleeding'],
    recommendedAction: fallback.urgency === 'emergency' ? 'Call 108 immediately or go to the nearest emergency hospital.' : 'Plan a visit to a nearby hospital or doctor and check the cost estimate.',
    disclaimer: 'This is general guidance only, not a medical diagnosis. Please see a doctor.',
  };

  try {
    const prompt = `Patient symptoms (language=${language}): "${String(message).trim()}"${age ? `\nAge: ${age}` : ''}${gender ? `\nGender: ${gender}` : ''}`;
    const { text, model } = await ai.generate({ prompt, system: TRIAGE_SYSTEM, json: true, temperature: 0.25, maxOutputTokens: 900 });
    const parsed = ai.parseJson(text);
    if (!parsed || !parsed.specialty) throw new Error('Unparseable AI response');
    const specialties = pricing.meta().specialties;
    const specialty = specialties.includes(parsed.specialty) ? parsed.specialty : base.specialty;
    const urgency = ['emergency', 'urgent', 'routine', 'self_care'].includes(parsed.urgency) ? parsed.urgency : base.urgency;
    const data = {
      specialty,
      specialtyConfidence: Math.max(0, Math.min(1, Number(parsed.specialtyConfidence) || 0.7)),
      urgency,
      summary: parsed.summary || base.summary,
      possibleAreas: Array.isArray(parsed.possibleAreas) ? parsed.possibleAreas.slice(0, 5) : [],
      suggestedTests: Array.isArray(parsed.suggestedTests) ? parsed.suggestedTests.slice(0, 5) : [],
      questionsToAsk: Array.isArray(parsed.questionsToAsk) ? parsed.questionsToAsk.slice(0, 5) : base.questionsToAsk,
      redFlags: Array.isArray(parsed.redFlags) ? parsed.redFlags.slice(0, 5) : base.redFlags,
      recommendedAction: parsed.recommendedAction || base.recommendedAction,
      disclaimer: parsed.disclaimer || base.disclaimer,
    };
    logAudit(req, 'assistant.triage', 'triage', specialty, { urgency });
    return res.json({ success: true, data: { ...data, aiModel: model, engine: 'gemini' } });
  } catch (e) {
    logAudit(req, 'assistant.triage.fallback', 'triage', base.specialty, { reason: e.message });
    return res.json({ success: true, data: { ...base, aiModel: '', engine: 'rule-fallback' } });
  }
});

/* -------------------- FRAUD / UNRELIABLE INFO CHECK ------------------ */
const FRAUD_RULES = [
  { type: 'guaranteed_cure', severity: 'high', re: /(100\s*%|guarantee[ds]?|pakka|pakka ilaaj|guaranteed cure|definite cure|hamesha theek|permanent cure)/i, explanation: 'No treatment can guarantee a 100% cure. This is a classic red flag of misleading health claims.' },
  { type: 'miracle_cure', severity: 'high', re: /(miracle|chamarkari|jhatpat theek|instant cure|magic cure|cure in \d+ days|ek hi dawai|no surgery needed|bina operation)/i, explanation: 'Miracle/instant cure language is not supported by medical evidence.' },
  { type: 'pressure_tactic', severity: 'medium', re: /(only today|sirf aaj|limited seats|abhi book karo|last chance|offer ends|turant payment|pay now|advance payment|full payment in advance)/i, explanation: 'Urgency or upfront-payment pressure is a common tactic in healthcare scams.' },
  { type: 'unverified_practitioner', severity: 'high', re: /(unregistered|bina degree|no degree|bina registration|jhola chhap|desi doctor|baba|tantrik|jhaad phook|guaranteed by baba)/i, explanation: 'Treatment from an unregistered practitioner or faith healer is unsafe and illegal for medical procedures.' },
  { type: 'too_good_price', severity: 'medium', re: /(free surgery|₹?\s?0\b|only ₹?\s?\d{2,3}\b.*(surgery|operation|implant)|sasta ilaaj|80% off|90% off)/i, explanation: 'Suspiciously low prices for major procedures often hide hidden charges or substandard care.' },
  { type: 'no_documentation', severity: 'medium', re: /(no bill|bina bill|no receipt|cash only|no prescription|bina parchi)/i, explanation: 'Refusal to provide a bill or prescription is a red flag — always insist on proper documentation.' },
  { type: 'imported_wonder_drug', severity: 'medium', re: /(imported wonder|secret formula|patent medicine|herbal cure for all|all diseases|sab bimariyon ka ilaaj)/i, explanation: 'Products claiming to cure all diseases or using secret formulas are not reliable.' },
  { type: 'fear_appeal', severity: 'low', re: /(warna|otherwise.*(die|death|mrityu|hospital)|if you don't.*(die|worse)|der se.*(khatam|death))/i, explanation: 'Fear-based messaging is used to pressure patients into quick decisions.' },
];

const VERIFY_SYSTEM = `You are SehatSaarthi AI's health-information reliability checker.
Analyse the user's text (a health claim, advertisement, medical bill, or advice) for signs of fraud, quackery, or unreliable medical information.
Return ONLY valid JSON:
{"verdict": "likely_genuine" | "caution" | "likely_unreliable", "trustScore": number 0-100,
 "flags": [{"type": string, "severity": "low"|"medium"|"high", "quote": string, "explanation": string}],
 "explanation": string (2-4 simple lines)}
Rules:
- Always write the output in pure English. Only if an output language is explicitly requested (other than English or auto), use that language's proper native script. NEVER use Hinglish (Roman-script Hindi mixed with English), even if the input text is Hinglish.
- Be fair: absence of red flags is not proof of genuineness — say that in the explanation.
- A normal hospital bill with itemised charges, registration number and GST should score high.
- Never invent quotes; quote only exact phrases from the text.`;

function heuristicVerify(text) {
  const flags = [];
  for (const r of FRAUD_RULES) {
    const m = String(text).match(r.re);
    if (m) flags.push({ type: r.type, severity: r.severity, quote: m[0], explanation: r.explanation });
  }
  const penalty = flags.reduce((s, f) => s + (f.severity === 'high' ? 28 : f.severity === 'medium' ? 15 : 7), 0);
  const trustScore = Math.max(5, Math.min(95, 82 - penalty));
  const verdict = trustScore >= 68 ? 'likely_genuine' : trustScore >= 40 ? 'caution' : 'likely_unreliable';
  return { verdict, trustScore, flags, explanation: flags.length ? `Found ${flags.length} warning sign(s) in the text. Treat this information with caution and verify with a qualified doctor.` : 'No obvious red flags found by rule-based checks. This does not prove the information is genuine — always verify with a qualified doctor.' };
}

router.post('/verify', optionalAuth, async (req, res) => {
  const { text } = req.body || {};
  if (!text || String(text).trim().length < 10) {
    return res.status(400).json({ success: false, message: 'Please paste a claim, message, advice or bill text (at least 10 characters)' });
  }
  const heuristic = heuristicVerify(text);
  let result = { ...heuristic, aiModel: '', method: 'rules' };

  try {
    const { text: out, model } = await ai.generate({ prompt: `Text to analyse:\n"""${String(text).slice(0, 4000)}"""`, system: VERIFY_SYSTEM, json: true, temperature: 0.15, maxOutputTokens: 900 });
    const parsed = ai.parseJson(out);
    if (parsed && parsed.verdict) {
      const flags = Array.isArray(parsed.flags) ? parsed.flags.filter((f) => f && f.type).slice(0, 8).map((f) => ({
        type: String(f.type), severity: ['low', 'medium', 'high'].includes(f.severity) ? f.severity : 'medium',
        quote: String(f.quote || ''), explanation: String(f.explanation || ''),
      })) : [];
      // Merge heuristic flags not already present
      for (const hf of heuristic.flags) if (!flags.some((f) => f.type === hf.type)) flags.push(hf);
      const aiScore = Math.max(0, Math.min(100, Number(parsed.trustScore)));
      const trustScore = Number.isFinite(aiScore) ? Math.round(aiScore * 0.65 + heuristic.trustScore * 0.35) : heuristic.trustScore;
      const verdict = trustScore >= 68 ? 'likely_genuine' : trustScore >= 40 ? 'caution' : 'likely_unreliable';
      result = { verdict, trustScore, flags, explanation: parsed.explanation || heuristic.explanation, aiModel: model, method: 'hybrid (rules + Gemini)' };
    }
  } catch { /* keep heuristic result */ }

  try {
    const saved = await ClaimCheck.create({
      user: req.user?._id || null, inputText: String(text).slice(0, 4000),
      verdict: result.verdict, trustScore: result.trustScore, flags: result.flags, explanation: result.explanation, aiModel: result.aiModel, method: result.method,
    });
    result.id = saved._id;
  } catch { /* ignore persistence error */ }
  logAudit(req, 'verify.checked', 'claim', result.id || '', { verdict: result.verdict, trustScore: result.trustScore });
  res.json({ success: true, data: result });
});

module.exports = router;
