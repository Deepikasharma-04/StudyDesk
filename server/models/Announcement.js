const { Schema, model } = require('mongoose');

module.exports = model('Announcement', new Schema({
  title: { type: String, required: [true, 'Title is required'], trim: true },
  message: { type: String, required: [true, 'Message is required'], trim: true },
  priority: { type: String, enum: ['Normal', 'Important', 'Urgent'], default: 'Normal' },
  targetStudents: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true }));
