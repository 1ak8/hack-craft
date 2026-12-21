const mongoose = require('mongoose');

const healthProfileSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  consent: {
    given: { type: Boolean, default: false },
    givenAt: { type: Date },
    revokedAt: { type: Date },
    purpose: { type: String, default: 'Personalised healthcare navigation, cost estimates and reminders' },
    version: { type: String, default: 'v1' },
  },
  fullName: { type: String, default: '', trim: true },
  age: { type: Number, min: 0, max: 120 },
  gender: { type: String, enum: ['male', 'female', 'other', ''], default: '' },
  cityId: { type: String, default: '' },
  bloodGroup: { type: String, default: '' },
  conditions: { type: [String], default: [] },
  allergies: { type: [String], default: [] },
  medications: { type: [String], default: [] },
  emergencyContact: { type: String, default: '' },
  abhaId: { type: String, default: '' },
}, { timestamps: true });

module.exports = mongoose.model('HealthProfile', healthProfileSchema);
