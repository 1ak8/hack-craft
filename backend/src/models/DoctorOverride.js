const mongoose = require('mongoose');

const doctorOverrideSchema = new mongoose.Schema({
  doctorId: { type: String, required: true, unique: true, index: true },
  fee: { type: Number, min: 0 },
  days: { type: String, default: '' },
  slots: { type: [String], default: [] },
  bio: { type: String, default: '' },
  teleconsult: { type: Boolean, default: true },
}, { timestamps: true });

module.exports = mongoose.model('DoctorOverride', doctorOverrideSchema);
