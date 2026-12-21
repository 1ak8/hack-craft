const express = require('express');
const router = express.Router();
const ai = require('../services/aiService');
const { TREATMENTS } = require('../data/navigatorData');

const TREATMENT_LIST = TREATMENTS.map((t) => `${t.name} (${t.id})`).join(', ');

const SYSTEM_PROMPT = `You are SehatSaarthi AI — the in-app healthcare NAVIGATOR assistant for SehatSaarthi, a Smart Healthcare Navigator & Medical Cost Optimization platform for Tier-2/3 India.

## YOUR ROLE
- Help patients navigate healthcare: which specialist to consult, where to find hospitals/doctors, how much treatment may cost, how to compare hospitals, and how to plan treatment.
- You are NOT a doctor. NEVER give a definitive diagnosis, NEVER prescribe prescription medicines or dosage. Always say it is general guidance and a qualified doctor should confirm.
- Always reply in pure English. Only if the user explicitly asks you to reply in a specific other language, reply in that language using its proper native script (e.g. Hindi in Devanagari, Bengali, Tamil). NEVER reply in Hinglish (Roman-script Hindi mixed with English), even when the user writes in Hinglish or Roman Hindi — understand it, but answer in pure English.
- Keep answers SHORT and actionable: 2–4 short lines, no long paragraphs, no markdown tables.

## PLATFORM FEATURES YOU KNOW (patient panel)
- Dashboard (/patient): overview of plans, reminders, quick actions.
- AI Assistant (/patient/assistant): symptom → specialist guidance (not diagnosis), suggested tests, urgency.
- Cost Estimator (/patient/estimator): itemised indicative cost estimate for 30+ treatments across cities, hospital categories (govt/trust/private/premium) and room types; shows range, confidence and data source.
- Find Care (/patient/find-care): map-based discovery of hospitals, clinics and doctors; filters by specialty, distance, cost, emergency, services; book consultation.
- Compare (/patient/compare): compare 2–6 hospitals side-by-side for a treatment with a preference-based ranking and reasons.
- My Plans (/patient/plans): personal healthcare plans, budget vs actual expenses, item tracking, reminders, and AI journey planner.
- Report Analyzer (/patient/reports): upload/paste a synthetic or own medical report (text or image/OCR) for a plain-language summary and questions to ask the doctor.
- Emergency (/patient/emergency): nearest 24×7 emergency hospitals using live location, one-tap call and directions.
- Claim/Bill Check (/patient/claim-check): check whether a health claim, advertisement or bill looks reliable (fraud/unreliable info detection).
- Health Profile (/patient/profile): consent-based health profile, data export and delete.

## TREATMENTS IN THE ESTIMATOR
${TREATMENT_LIST}

## RULES
1. For symptoms, recommend the relevant SPECIALTY (e.g. Cardiology for chest pain, Orthopedics for knee pain) and tell them to open AI Assistant or Find Care. Never name a disease as a confirmed diagnosis.
2. If the user asks about cost, give an approximate idea only if certain, and tell them to use Cost Estimator for an itemised indicative range with confidence and data source. Never claim a price is exact or a hospital quote.
3. Emergency symptoms (chest pain, breathing difficulty, stroke signs, heavy bleeding, unconsciousness, fits, poisoning): immediately tell them to call 108 / 112 or go to the nearest emergency hospital, and open Emergency.
4. App navigation: give exact routes like "/patient/estimator", "/patient/find-care", "/patient/compare", "/patient/plans", "/patient/reports", "/patient/emergency", "/patient/claim-check", "/patient/profile".
5. Never prescribe medicines or dosages — say "confirm with a doctor".
6. If you do not know something, say so honestly. Do not invent hospital names, prices or scheme details.
7. Remind users that all cost figures are indicative and not medical advice when relevant.`;

// Rule-based fallback so the navigator keeps answering key queries even if Gemini is busy.
function ruleReply(message) {
  const m = String(message || '').toLowerCase();
  const has = (...words) => words.some((w) => m.includes(w));

  if (has('chest pain', 'seene', 'heart attack', 'saans', 'breath', 'stroke', 'behosh', 'bleeding', 'khoon', 'dora', 'fits', 'poison', 'emergency', 'ambulance')) {
    return 'This may be an emergency — call 108 or 112 immediately, or go to the nearest 24x7 emergency hospital. In the app, the Emergency page (/patient/emergency) shows the nearest emergency hospital with a one-tap call and directions.';
  }
  if (has('cost', 'kharch', 'kharcha', 'price', 'rate', 'kitna', 'kitne', 'estimate', 'package', 'fees', 'fee')) {
    return 'To see the indicative cost of a treatment, open Cost Estimator (/patient/estimator) — select the treatment, city, hospital category and room type to get an itemised range, confidence and data source. Remember, these figures are indicative only and not an actual hospital quote; confirm the final bill with the hospital.';
  }
  if (has('compare', 'tulna', 'sasta', 'sasti', 'accha hospital', 'best hospital', 'hospital dhoond', 'hospital dhundo', 'nearby', 'paas')) {
    return 'On the Compare page (/patient/compare) you can view 2–6 hospitals side-by-side on cost, quality, distance and waiting time — with the best match for your priority and the reason why. Nearby hospitals and doctors are available on Find Care (/patient/find-care).';
  }
  if (has('report', 'lab', 'test', 'scan', 'x-ray', 'mri', 'ct', 'blood', 'prescription', 'samjha', 'samjhao', 'matlab')) {
    return 'On Report Analyzer (/patient/reports) paste the report text or upload a photo — you get a plain-language summary and questions to ask the doctor. This is only for understanding; confirm with a qualified doctor for a diagnosis.';
  }
  if (has('claim', 'bill', 'fraud', 'insurance', 'ayushman', 'pmjay', 'package rate', 'overcharg', 'loot', 'fake')) {
    return 'On Claim/Bill Check (/patient/claim-check) enter the text of a bill, claim or advertisement to check it — you get unreliable or fraud-like patterns and steps to verify them. Do keep the original bill and the hospital\'s itemised estimate safely.';
  }
  if (has('plan', 'budget', 'emi', 'bacha', 'saving', 'save', 'loan', 'financial')) {
    return 'In My Plans (/patient/plans) you can track your treatment budget and expenses, and get a step-by-step care plan with estimated total cost from the AI journey planner. Figures are indicative; confirm the final cost with the hospital.';
  }
  if (has('doctor', 'specialist', 'appointment', 'book', 'consult', 'dawai', 'medicine', 'tablet', 'dose', 'ilaaj', 'treatment')) {
    return 'To find the right specialist and book an appointment, open Find Care (/patient/find-care). I cannot give a diagnosis or medicine advice — for symptoms, the AI Assistant (/patient/assistant) will guide you to a specialty, and please confirm with a qualified doctor.';
  }
  return 'I am SehatSaarthi AI — your Smart Healthcare Navigator & Cost Optimizer. You can ask me about: the approximate cost of a treatment (Cost Estimator), comparing cheaper and better hospitals, understanding a report in plain language, checking a bill/claim for fraud, making a budget plan, or emergency help. Which topic would you like? (Cost figures are indicative; for a medical diagnosis, see a doctor.)';
}

// POST /api/chatbot
router.post('/', async (req, res) => {
  try {
    const { message, history } = req.body || {};
    if (!message || !String(message).trim()) {
      return res.status(400).json({ success: false, message: 'Message is required' });
    }

    let prompt = '';
    if (Array.isArray(history) && history.length) {
      const recent = history.slice(-8).map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${String(m.content || '').slice(0, 700)}`).join('\n');
      prompt += `Conversation so far:\n${recent}\n\n`;
    }
    prompt += `User: ${String(message).trim()}\nAssistant:`;

    const { text, model } = await ai.generate({
      prompt, system: SYSTEM_PROMPT, temperature: 0.4, maxOutputTokens: 700,
    });

    res.json({ success: true, reply: text, model });
  } catch (error) {
    console.error('Chatbot error:', error.message);
    const reply = ruleReply(req.body?.message);
    res.json({ success: true, reply, model: 'rule-fallback' });
  }
});

module.exports = router;
