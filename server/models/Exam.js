const { Schema, model } = require('mongoose');

const examSchema = new Schema({
  title: { type: String, required: [true, 'Exam title is required'], trim: true },
  subject: { type: Schema.Types.ObjectId, ref: 'Subject', required: [true, 'Subject is required'] },
  examDate: { type: Date, required: [true, 'Exam date is required'] },
  startTime: { type: String, trim: true, default: '10:00' },
  durationMinutes: { type: Number, default: 120, min: 15, max: 360 },
  room: { type: String, trim: true, default: '' },
  syllabus: { type: String, trim: true, default: '' },
  totalMarks: { type: Number, default: 100, min: 1 },
  isShared: { type: Boolean, default: true },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });

module.exports = model('Exam', examSchema);
