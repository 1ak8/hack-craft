const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  patientName: { type: String, default: '' },
  patientPhone: { type: String, default: '' },
  doctorId: { type: String, required: true, index: true },
  doctorName: { type: String, required: true },
  specialty: { type: String, default: '' },
  doctorEmail: { type: String, default: '', index: true },
  hospitalId: { type: String, required: true },
  hospitalName: { type: String, default: '' },
  hospitalCity: { type: String, default: '' },
  date: { type: Date, required: true },
  timeSlot: { type: String, required: true },
  type: { type: String, enum: ['in_person', 'teleconsultation'], default: 'in_person' },
  reason: { type: String, default: '' },
  status: { type: String, enum: ['scheduled', 'confirmed', 'completed', 'cancelled'], default: 'scheduled' },
  tokenNumber: { type: Number },
  fee: { type: Number, default: 0 },
}, { timestamps: true });

bookingSchema.pre('save', function preSave(next) {
  if (!this.tokenNumber) this.tokenNumber = Math.floor(Math.random() * 9000) + 1000;
  next();
});

module.exports = mongoose.model('Booking', bookingSchema);
