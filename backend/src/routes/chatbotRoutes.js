const express = require('express');
const router = express.Router();
const ai = require('../services/aiService');
const { TREATMENTS } = require('../data/navigatorData');

const TREATMENT_LIST = TREATMENTS.map((t) => `${t.name} (${t.id})`).join(', ');

const SYSTEM_PROMPT = `You are SehatSaarthi AI — the in-app healthcare NAVIGATOR assistant for SehatSaarthi, a Smart Healthcare Navigator & Medical Cost Optimization platform for Tier-2/3 India.

## YOUR ROLE
- Help patients navigate healthcare: which specialist to consult, where to find hospitals/doctors, how much treatment may cost, how to compare hospitals, and how to plan treatment.
- You are NOT a doctor. NEVER give a definitive diagnosis, NEVER prescribe prescription medicines or dosage. Always say it is general guidance and a qualified doctor should confirm.
- Reply in the SAME language the user writes in (Hindi, English or Hinglish). Prefer simple Hindi/Hinglish unless the user writes in English.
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
5. Never prescribe medicines or dosages — say "doctor se confirm karein".
6. If you do not know something, say so honestly. Do not invent hospital names, prices or scheme details.
7. Remind users that all cost figures are indicative and not medical advice when relevant.`;

// Rule-based fallback so the navigator keeps answering key queries even if Gemini is busy.
function ruleReply(message) {
  const m = String(message || '').toLowerCase();
  const has = (...words) => words.some((w) => m.includes(w));

  if (has('chest pain', 'seene', 'heart attack', 'saans', 'breath', 'stroke', 'behosh', 'bleeding', 'khoon', 'dora', 'fits', 'poison', 'emergency', 'ambulance')) {
    return 'Ye emergency ho sakti hai — turant 108 ya 112 dial karein ya nazdeeki 24x7 emergency hospital jaayein. App mein Emergency page (/patient/emergency) se nearest emergency hospital, call aur directions ek tap mein milenge.';
  }
  if (has('cost', 'kharch', 'kharcha', 'price', 'rate', 'kitna', 'kitne', 'estimate', 'package', 'fees', 'fee')) {
    return 'Treatment ka indicative kharcha jaanne ke liye Cost Estimator (/patient/estimator) kholein — treatment, city, hospital category aur room type chunne par itemised range, confidence aur data source milta hai. Yaad rahe, ye figures sirf indicative hain, actual hospital quote nahi; final bill hospital se confirm karein.';
  }
  if (has('compare', 'tulna', 'sasta', 'sasti', 'accha hospital', 'best hospital', 'hospital dhoond', 'hospital dhundo', 'nearby', 'paas')) {
    return 'Compare page (/patient/compare) par 2–6 hospitals ko cost, quality, distance aur waiting time par side-by-side dekh sakte hain — aapki priority ke hisaab se best match aur reason ke saath. Nazdeeki hospitals aur doctors Find Care (/patient/find-care) par milenge.';
  }
  if (has('report', 'lab', 'test', 'scan', 'x-ray', 'mri', 'ct', 'blood', 'prescription', 'samjha', 'samjhao', 'matlab')) {
    return 'Report Analyzer (/patient/reports) par report ka text paste karein ya photo upload karein — simple language mein summary aur doctor se poochne wale sawaal milenge. Ye sirf samajhne ke liye hai, diagnosis ke liye qualified doctor se confirm karein.';
  }
  if (has('claim', 'bill', 'fraud', 'insurance', 'ayushman', 'pmjay', 'package rate', 'overcharg', 'loot', 'fake')) {
    return 'Claim/Bill Check (/patient/claim-check) par bill, claim ya advertisement ka text daal kar check karein — unreliable ya fraud-lagne wale patterns aur verify karne ke steps milte hain. Original bill aur hospital ka itemised estimate zaroor sambhal kar rakhein.';
  }
  if (has('plan', 'budget', 'emi', 'bacha', 'saving', 'save', 'loan', 'financial')) {
    return 'My Plans (/patient/plans) mein apna treatment budget aur expenses track karein, aur AI journey planner se care ka step-by-step plan aur estimated total cost paayein. Figures indicative hote hain, final cost hospital se confirm karein.';
  }
  if (has('doctor', 'specialist', 'appointment', 'book', 'consult', 'dawai', 'medicine', 'tablet', 'dose', 'ilaaj', 'treatment')) {
    return 'Sahi specialist dhoondhne aur appointment book karne ke liye Find Care (/patient/find-care) kholein. Main diagnosis ya dawai ki salah nahi de sakta — lakshanon ke liye AI Assistant (/patient/assistant) specialty guide karega aur qualified doctor se confirm karein.';
  }
  return 'Main SehatSaarthi AI hoon — aapka Smart Healthcare Navigator & Cost Optimizer. Aap mujhse pooch sakte hain: treatment ka approximate kharcha (Cost Estimator), sasta aur accha hospital compare karna, report simple language mein samajhna, bill/claim fraud check karna, budget plan banana, ya emergency help. Kaunsa topic chahiye? (Cost figures indicative hote hain, medical diagnosis ke liye doctor se milein.)';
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
