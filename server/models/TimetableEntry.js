const { Schema, model } = require('mongoose');

const timetableEntrySchema = new Schema({
  subject: { type: Schema.Types.ObjectId, ref: 'Subject', default: null },
  title: { type: String, trim: true, default: '' },
  teacher: { type: String, trim: true, default: '' },
  dayOfWeek: {
    type: String,
    enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    required: true,
  },
  startTime: { type: String, required: [true, 'Start time is required'], trim: true },
  endTime: { type: String, required: [true, 'End time is required'], trim: true },
  classroom: { type: String, trim: true, default: '' },
  entryType: { type: String, enum: ['class', 'lab', 'study'], default: 'class' },
  isShared: { type: Boolean, default: true },
  user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });

module.exports = model('TimetableEntry', timetableEntrySchema);
