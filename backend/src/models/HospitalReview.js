const mongoose = require('mongoose');

const moderationEntrySchema = new mongoose.Schema({
  actorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  actorName: { type: String, default: '' },
  action: { type: String, enum: ['flagged', 'dismissed', 'hidden', 'restored', 'appealed', 'appeal_approved', 'appeal_rejected'], required: true },
  reason: { type: String, default: '' },
  at: { type: Date, default: Date.now },
}, { _id: false });

const hospitalReviewSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  authorName: { type: String, default: 'Verified User' },
  hospitalId: { type: String, required: true, index: true },
  hospitalName: { type: String, default: '' },
  rating: { type: Number, required: true, min: 1, max: 5 },
  title: { type: String, default: '', trim: true, maxlength: 140 },
  comment: { type: String, required: true, trim: true, maxlength: 1500 },
  normalizedHash: { type: String, index: true },
  language: { type: String, default: 'en' },
  revision: { type: Number, default: 1 },
  status: { type: String, enum: ['published', 'hidden', 'withdrawn'], default: 'published', index: true },
  queueStatus: { type: String, enum: ['clean', 'flagged', 'dismissed', 'actioned'], default: 'clean', index: true },
  screening: {
    anomalyScore: { type: Number, default: 0, min: 0, max: 100 },
    signals: { type: [String], default: [] },
    reasons: { type: [String], default: [] },
    maxSimilarity: { type: Number, default: 0 },
    matchedExcerpt: { type: String, default: '' },
    method: { type: String, default: 'tfidf-mad-v1' },
    screenedAt: { type: Date, default: Date.now },
  },
  reports: {
    type: [{
      user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      reason: { type: String, default: '' },
      at: { type: Date, default: Date.now },
    }],
    default: [],
  },
  appeal: {
    status: { type: String, enum: ['none', 'pending', 'approved', 'rejected'], default: 'none' },
    reason: { type: String, default: '' },
    submittedAt: { type: Date },
  },
  moderationHistory: { type: [moderationEntrySchema], default: [] },
}, { timestamps: true });

module.exports = mongoose.model('HospitalReview', hospitalReviewSchema);
