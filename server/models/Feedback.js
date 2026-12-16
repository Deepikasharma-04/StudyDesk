const { Schema, model } = require('mongoose');

module.exports = model('Feedback', new Schema({
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  subject: { type: String, required: [true, 'Subject is required'], trim: true },
  category: { type: String, enum: ['General', 'Course Content', 'Assignment', 'Technical Issue'], default: 'General' },
  message: { type: String, required: [true, 'Feedback message is required'], trim: true },
  status: { type: String, enum: ['Pending', 'Reviewed'], default: 'Pending' },
  adminNote: { type: String, trim: true, default: '' },
  reviewedAt: { type: Date },
  reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true }));
