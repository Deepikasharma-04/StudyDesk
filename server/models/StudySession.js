const { Schema, model } = require('mongoose');

const studySessionSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['focus', 'short', 'long'], default: 'focus' },
  durationMinutes: { type: Number, required: true, min: 1, max: 240 },
  subject: { type: Schema.Types.ObjectId, ref: 'Subject', default: null },
  notes: { type: String, trim: true, default: '' },
  completedAt: { type: Date, default: Date.now, index: true },
}, { timestamps: true });

module.exports = model('StudySession', studySessionSchema);
