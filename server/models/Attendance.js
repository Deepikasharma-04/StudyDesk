const { Schema, model } = require('mongoose');

const attendanceSchema = new Schema({
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  subject: { type: Schema.Types.ObjectId, ref: 'Subject', required: true, index: true },
  date: { type: Date, required: true, index: true },
  status: { type: String, enum: ['Present', 'Absent', 'Leave'], required: true, default: 'Present' },
  remarks: { type: String, trim: true, default: '' },
  markedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true });

attendanceSchema.index({ student: 1, subject: 1, date: 1 }, { unique: true });

module.exports = model('Attendance', attendanceSchema);
