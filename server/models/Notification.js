const { Schema, model } = require('mongoose');

const notificationSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: {
    type: String,
    enum: ['assignment', 'exam', 'announcement', 'material', 'quiz', 'account', 'feedback'],
    default: 'announcement',
  },
  title: { type: String, required: true, trim: true },
  message: { type: String, required: true, trim: true },
  link: { type: String, trim: true, default: '' },
  isRead: { type: Boolean, default: false, index: true },
  relatedId: { type: String, default: '' },
}, { timestamps: true });

module.exports = model('Notification', notificationSchema);
