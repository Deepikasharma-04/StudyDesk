const { Schema, model } = require('mongoose');

module.exports = model('Assignment', new Schema({
  title: { type: String, required: [true, 'Title is required'], trim: true },
  description: String,
  subject: { type: Schema.Types.ObjectId, ref: 'Subject', required: [true, 'Subject is required'] },
  dueDate: { type: Date, required: [true, 'Due date is required'] },
  priority: { type: String, enum: ['Low', 'Medium', 'High'], default: 'Medium' },
  status: { type: String, enum: ['Pending', 'In Progress', 'Completed'], default: 'Pending' },
  maxMarks: { type: Number, default: 100, min: 1 },
  assignedStudents: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  isShared: { type: Boolean, default: true },
}, { timestamps: true }));
