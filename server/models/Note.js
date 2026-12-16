const { Schema, model } = require('mongoose');

module.exports = model('Note', new Schema({
  title: { type: String, required: [true, 'Title is required'], trim: true },
  content: { type: String, required: [true, 'Content is required'] },
  subject: { type: Schema.Types.ObjectId, ref: 'Subject' },
  tags: [{ type: String, trim: true }],
  pinned: { type: Boolean, default: false },
  bookmarked: { type: Boolean, default: false },
  user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
}, { timestamps: true }));
