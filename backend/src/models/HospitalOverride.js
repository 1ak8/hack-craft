const mongoose = require('mongoose');

const hospitalOverrideSchema = new mongoose.Schema({
  hospitalId: { type: String, required: true, unique: true, index: true },
  priceIndex: { type: Number, min: 0.05, max: 3 },
  emergency: { type: Boolean },
  verified: { type: Boolean },
  flagged: { type: Boolean, default: false },
  flagReason: { type: String, default: '' },
  flagSeverity: { type: String, enum: ['low', 'medium', 'high', ''], default: '' },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  updatedByName: { type: String, default: '' },
}, { timestamps: true });

module.exports = mongoose.model('HospitalOverride', hospitalOverrideSchema);
