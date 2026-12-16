const { Schema, model } = require('mongoose');

const calendarEventSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: [true, 'Event title is required'], trim: true },
  type: {
    type: String,
    enum: ['study', 'exam', 'assignment', 'class', 'reminder'],
    default: 'study',
  },
  date: { type: Date, required: [true, 'Event date is required'] },
  startTime: { type: String, trim: true, default: '' },
  endTime: { type: String, trim: true, default: '' },
  subject: { type: Schema.Types.ObjectId, ref: 'Subject', default: null },
  location: { type: String, trim: true, default: '' },
  description: { type: String, trim: true, default: '' },
}, { timestamps: true });

module.exports = model('CalendarEvent', calendarEventSchema);
