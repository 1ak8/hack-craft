const mongoose = require('mongoose');

const billLineSchema = new mongoose.Schema({
  description: { type: String, required: true, trim: true },
  category: {
    type: String,
    enum: ['consultation', 'diagnostic', 'procedure', 'medicine', 'stay', 'followup', 'other'],
    default: 'other',
  },
  qty: { type: Number, default: 1, min: 0 },
  unitPrice: { type: Number, default: 0, min: 0 },
  discount: { type: Number, default: 0, min: 0 },
  tax: { type: Number, default: 0, min: 0 },
  printedTotal: { type: Number, default: 0, min: 0 },
  expectedTotal: { type: Number, default: 0, min: 0 },
  date: { type: String, default: '' },
}, { _id: true });

const billFindingSchema = new mongoose.Schema({
  lineIndex: { type: Number, default: -1 },
  itemLabel: { type: String, default: '' },
  type: { type: String, required: true },
  origin: { type: String, enum: ['calculation', 'matching_rule', 'tariff_comparison', 'trained_model'], required: true },
  severity: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  observedAmount: { type: Number, default: 0 },
  expectedAmount: { type: Number, default: null },
  difference: { type: Number, default: 0 },
  reason: { type: String, required: true },
  staffQuestion: { type: String, default: '' },
  dismissed: { type: Boolean, default: false },
  dismissReason: { type: String, default: '' },
}, { _id: true });

const billAuditSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  title: { type: String, default: 'Hospital Bill Audit' },
  hospitalCategory: { type: String, default: 'private' },
  cityId: { type: String, default: 'bhopal' },
  hasPackage: { type: Boolean, default: false },
  declaredTotal: { type: Number, default: null },
  computedSubtotal: { type: Number, default: 0 },
  printedSubtotal: { type: Number, default: 0 },
  lines: { type: [billLineSchema], default: [] },
  findings: { type: [billFindingSchema], default: [] },
  checksRun: { type: [String], default: [] },
  checksSkipped: { type: [{ check: String, reason: String }], default: [] },
  importedToPlanId: { type: mongoose.Schema.Types.ObjectId, ref: 'HealthPlan', default: null },
}, { timestamps: true });

module.exports = mongoose.model('BillAudit', billAuditSchema);
