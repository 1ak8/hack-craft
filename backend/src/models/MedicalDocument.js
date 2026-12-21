const mongoose = require('mongoose');

const medicalDocumentSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, default: 'Medical document', trim: true },
  kind: { type: String, enum: ['lab_report', 'prescription', 'bill', 'discharge', 'other'], default: 'lab_report' },
  source: { type: String, enum: ['text', 'image', 'sample'], default: 'text' },
  extractedText: { type: String, default: '' },
  summary: {
    plainSummary: { type: String, default: '' },
    keyFindings: { type: [{ label: String, value: String, status: String }], default: [] },
    questionsForDoctor: { type: [String], default: [] },
    riskFlags: { type: [String], default: [] },
    language: { type: String, default: 'en' },
  },
  aiModel: { type: String, default: '' },
}, { timestamps: true });

module.exports = mongoose.model('MedicalDocument', medicalDocumentSchema);
