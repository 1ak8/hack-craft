const mongoose = require('mongoose');

const estimateLogSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  treatmentId: { type: String, index: true },
  treatmentName: { type: String },
  group: { type: String },
  cityId: { type: String, index: true },
  city: { type: String },
  hospitalCategory: { type: String },
  hospitalId: { type: String },
  roomCategory: { type: String },
  low: Number, mid: Number, high: Number,
  confidence: Number,
  source: { type: String, default: 'estimate' }, // estimate | predict
}, { timestamps: true });

module.exports = mongoose.model('EstimateLog', estimateLogSchema);
