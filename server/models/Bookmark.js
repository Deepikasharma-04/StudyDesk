const { Schema, model } = require('mongoose');

const bookmarkSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: [true, 'Bookmark title is required'], trim: true },
  url: { type: String, required: [true, 'URL is required'], trim: true },
  category: { type: String, trim: true, default: 'Resource' },
  subject: { type: Schema.Types.ObjectId, ref: 'Subject', default: null },
  notes: { type: String, trim: true, default: '' },
}, { timestamps: true });

module.exports = model('Bookmark', bookmarkSchema);
