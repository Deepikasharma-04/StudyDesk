const { Schema, model } = require('mongoose');

module.exports = model('Task', new Schema({
  title: { type: String, required: [true, 'Title is required'], trim: true },
  description: String,
  dueDate: Date,
  reminderAt: Date,
  priority: { type: String, enum: ['Low', 'Medium', 'High'], default: 'Medium' },
  category: { type: String, trim: true, default: 'General' },
  subject: { type: Schema.Types.ObjectId, ref: 'Subject' },
  completed: { type: Boolean, default: false },
  completedAt: Date,
  user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true }));
