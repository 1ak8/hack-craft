const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const MedicalDocument = require('../models/MedicalDocument');
const { protect } = require('../middleware/authMiddleware');
const { logAudit } = require('../utils/audit');
const ai = require('../services/aiService');
const { DATASET_META } = require('../data/navigatorData');

router.use(protect);

/* Synthetic sample reports (clearly labelled, for demo / judges) */
const SAMPLES = [
  {
    id: 'cbc-anemia',
    title: 'Complete Blood Count (CBC) — Sample',
    kind: 'lab_report',
    text: `SEHATSARTHI DIAGNOSTICS — COMPLETE BLOOD COUNT (SYNTHETIC SAMPLE)
Patient: Demo Patient | Age: 34 / Female | Ref. by: Dr. R. Sharma
Hemoglobin: 9.2 g/dL (Ref 12.0 - 15.5)
RBC Count: 3.9 million/uL (Ref 4.0 - 5.2)
WBC Count: 11,800 /uL (Ref 4,000 - 11,000)
Platelet Count: 2.1 lakh/uL (Ref 1.5 - 4.1)
MCV: 76 fL (Ref 80 - 100)
Serum Ferritin: 9 ng/mL (Ref 15 - 150)
ESR: 28 mm/hr (Ref 0 - 20)
Impression: Microcytic hypochromic anemia with mild leukocytosis.`,
  },
  {
    id: 'lipid-diabetes',
    title: 'Lipid Profile & HbA1c — Sample',
    kind: 'lab_report',
    text: `SEHATSARTHI DIAGNOSTICS — BIOCHEMISTRY (SYNTHETIC SAMPLE)
Patient: Demo Patient | Age: 52 / Male
Fasting Blood Sugar: 148 mg/dL (Ref 70 - 100)
HbA1c: 8.1 % (Ref < 5.7)
Total Cholesterol: 238 mg/dL (Ref < 200)
LDL Cholesterol: 162 mg/dL (Ref < 100)
HDL Cholesterol: 34 mg/dL (Ref > 40)
Triglycerides: 210 mg/dL (Ref < 150)
Serum Creatinine: 1.4 mg/dL (Ref 0.7 - 1.3)
Impression: Poorly controlled diabetes with dyslipidemia.`,
  },
  {
    id: 'chest-xray',
    title: 'Chest X-Ray Report — Sample',
    kind: 'lab_report',
    text: `SEHATSARTHI IMAGING — CHEST X-RAY PA (SYNTHETIC SAMPLE)
Patient: Demo Patient | Age: 29 / Male
Findings: Bilateral lower zone patchy opacities noted. Cardiac silhouette appears normal. No pleural effusion or pneumothorax seen. Bony cage intact.
Impression: Patchy opacities in bilateral lower zones — suggestive of infective etiology. Clinical correlation advised.`,
  },
];

const SUMMARY_SYSTEM = `You are SehatSaarthi AI — a medical report explainer for patients in Tier-2/3 India.
You are given a lab report / prescription / discharge summary / bill (text, or an image to OCR first).
Tasks:
1. If an image is provided, extract the readable text from the document into "extractedText". If text is provided, copy it into "extractedText".
2. Explain the report in simple, calm English. Only if the language hint explicitly asks for a specific other language, use that language's proper native script. NEVER use Hinglish (Roman-script Hindi mixed with English). NO diagnosis, NO prescribing medicines.
3. List key findings with values and a status: "normal" | "high" | "low" | "borderline" | "unknown" (only judge against reference ranges printed in the report; if not printed, use "unknown").
4. Give 2-5 questions the patient should ask their doctor.
5. riskFlags: short plain-language warnings for clearly critical/abnormal values (e.g. very low hemoglobin, very high sugar) — advise showing the report to a doctor soon. If nothing critical, return [].
6. If the image is unreadable or not a medical document, return plainSummary explaining that and keyFindings [].
Return ONLY valid JSON:
{"title": string, "kind": "lab_report"|"prescription"|"bill"|"discharge"|"other", "extractedText": string, "language": string,
 "plainSummary": string (3-5 lines), "keyFindings": [{"label": string, "value": string, "status": string}],
 "questionsForDoctor": [string], "riskFlags": [string]}`;

router.get('/samples', (req, res) => {
  res.json({ success: true, data: SAMPLES });
});

router.get('/', async (req, res) => {
  const rows = await MedicalDocument.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(30).lean();
  res.json({ success: true, count: rows.length, data: rows });
});

router.post('/', async (req, res) => {
  try {
    const { title = 'Medical document', kind = 'lab_report', source = 'text', text = '', imageBase64 = '', mimeType = 'image/jpeg', language = 'English' } = req.body || {};
    const hasImage = source === 'image' && imageBase64;
    const cleanText = String(text || '').trim();
    if (!hasImage && cleanText.length < 15) {
      return res.status(400).json({ success: false, message: 'Provide report text (at least 15 characters) or upload a clear image' });
    }
    if (hasImage && imageBase64.length > 7 * 1024 * 1024) {
      return res.status(413).json({ success: false, message: 'Image too large. Please upload an image under 5 MB.' });
    }

    let prompt = `Document type hint: ${kind}\nLanguage hint: ${language}\n`;
    if (hasImage) prompt += 'The attached image is the medical document. Extract its text (OCR) and summarise it.';
    else prompt += `Document text:\n"""${cleanText.slice(0, 9000)}"""`;

    let parsed = null; let model = '';
    try {
      const out = await ai.generate({
        prompt, system: SUMMARY_SYSTEM, json: true, temperature: 0.2, maxOutputTokens: 1800,
        ...(hasImage ? { image: { mimeType, data: imageBase64.replace(/^data:[^;]+;base64,/, '') } } : {}),
      });
      parsed = ai.parseJson(out.text);
      model = out.model;
    } catch (e) {
      if (!hasImage) {
        // Deterministic fallback for text-only mode so the demo never breaks
        parsed = {
          title, kind, extractedText: cleanText, language,
          plainSummary: 'AI summariser is temporarily busy. Here is your report text for reference. Please show it to a qualified doctor for interpretation.',
          keyFindings: [], questionsForDoctor: ['Is any value in this report outside the normal range?', 'Should I get any additional tests done?'], riskFlags: [],
        };
      } else {
        return res.status(502).json({ success: false, message: `AI report reader unavailable: ${e.message}` });
      }
    }
    if (!parsed) return res.status(502).json({ success: false, message: 'AI returned an unreadable response. Please try again.' });

    const statuses = ['normal', 'high', 'low', 'borderline', 'unknown'];
    const doc = await MedicalDocument.create({
      user: req.user._id,
      title: String(parsed.title || title).slice(0, 140),
      kind: ['lab_report', 'prescription', 'bill', 'discharge', 'other'].includes(parsed.kind) ? parsed.kind : kind,
      source: hasImage ? 'image' : (source === 'sample' ? 'sample' : 'text'),
      extractedText: String(parsed.extractedText || cleanText).slice(0, 20000),
      summary: {
        plainSummary: String(parsed.plainSummary || ''),
        keyFindings: Array.isArray(parsed.keyFindings) ? parsed.keyFindings.slice(0, 20).map((k) => ({
          label: String(k.label || ''), value: String(k.value || ''),
          status: statuses.includes(k.status) ? k.status : 'unknown',
        })) : [],
        questionsForDoctor: Array.isArray(parsed.questionsForDoctor) ? parsed.questionsForDoctor.slice(0, 6).map(String) : [],
        riskFlags: Array.isArray(parsed.riskFlags) ? parsed.riskFlags.slice(0, 5).map(String) : [],
        language: String(parsed.language || language),
      },
      aiModel: model,
    });
    logAudit(req, 'document.analysed', 'document', doc._id, { source: doc.source, model });
    res.status(201).json({ success: true, data: doc, disclaimer: DATASET_META.disclaimer });
  } catch (e) {
    res.status(e.status || 500).json({ success: false, message: e.message });
  }
});

router.delete('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid document id' });
  const deleted = await MedicalDocument.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!deleted) return res.status(404).json({ success: false, message: 'Document not found' });
  logAudit(req, 'document.deleted', 'document', req.params.id);
  res.json({ success: true, message: 'Document deleted' });
});

module.exports = router;
