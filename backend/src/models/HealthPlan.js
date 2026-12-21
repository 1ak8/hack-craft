const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema({
  label: { type: String, required: true, trim: true },
  category: {
    type: String,
    enum: ['consultation', 'diagnostic', 'procedure', 'medicine', 'stay', 'followup', 'other'],
    default: 'other',
  },
  plannedCost: { type: Number, default: 0, min: 0 },
  actualCost: { type: Number, default: 0, min: 0 },
  status: { type: String, enum: ['planned', 'done', 'skipped'], default: 'planned' },
  dueDate: { type: Date },
  doneAt: { type: Date },
  note: { type: String, default: '' },
}, { _id: true });

const reminderSchema = new mongoose.Schema({
  text: { type: String, required: true },
  date: { type: Date, required: true },
  done: { type: Boolean, default: false },
}, { _id: true });

const journeyStepSchema = new mongoose.Schema({
  phase: { type: String, default: '' },
  title: { type: String, default: '' },
  detail: { type: String, default: '' },
  startDay: { type: Number, default: 0 },
  endDay: { type: Number, default: 0 },
  estCost: { type: Number, default: 0 },
  tips: { type: [String], default: [] },
}, { _id: false });

const healthPlanSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true },
  treatmentId: { type: String, default: '' },
  treatmentName: { type: String, default: '' },
  specialty: { type: String, default: '' },
  hospitalId: { type: String, default: '' },
  hospitalName: { type: String, default: '' },
  city: { type: String, default: '' },
  targetDate: { type: Date },
  budget: { type: Number, default: 0, min: 0 },
  notes: { type: String, default: '' },
  status: { type: String, enum: ['active', 'completed', 'archived'], default: 'active' },
  items: { type: [itemSchema], default: [] },
  reminders: { type: [reminderSchema], default: [] },
  estimate: {
    low: Number, mid: Number, high: Number, confidence: Number, roomCategory: String,
    modelVersion: String,
  },
  budgetRiskSnapshot: {
    budget: Number,
    overrunProbability: Number,
    typicalGap: Number,
    planningBuffer: Number,
    p50: Number,
    p90: Number,
    capturedAt: Date,
  },
  importedAuditIds: { type: [String], default: [] },
  journey: { type: [journeyStepSchema], default: [] },
  journeySummary: { type: String, default: '' },
  journeyGeneratedAt: { type: Date },
}, { timestamps: true });

healthPlanSchema.virtual('totals').get(function totals() {
  const planned = this.items.reduce((s, i) => s + (Number(i.plannedCost) || 0), 0);
  const actual = this.items.reduce((s, i) => s + (Number(i.actualCost) || 0), 0);
  const done = this.items.filter((i) => i.status === 'done').length;
  return { planned, actual, remaining: Math.max(0, (this.budget || planned) - actual), done, total: this.items.length };
});

healthPlanSchema.set('toJSON', { virtuals: true });
healthPlanSchema.set('toObject', { virtuals: true });

module.exports = mongoose.model('HealthPlan', healthPlanSchema);
