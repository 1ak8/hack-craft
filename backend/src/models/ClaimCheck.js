const mongoose = require('mongoose');

const claimCheckSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
  inputText: { type: String, required: true },
  verdict: { type: String, enum: ['likely_genuine', 'caution', 'likely_unreliable'], default: 'caution' },
  trustScore: { type: Number, default: 50, min: 0, max: 100 },
  flags: { type: [{ type: { type: String }, severity: String, quote: String, explanation: String }], default: [] },
  explanation: { type: String, default: '' },
  aiModel: { type: String, default: '' },
  method: { type: String, default: 'hybrid' },
}, { timestamps: true });

module.exports = mongoose.model('ClaimCheck', claimCheckSchema);
