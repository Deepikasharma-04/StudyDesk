const { Schema, model } = require('mongoose');

const materialSchema = new Schema({
  title: { type: String, required: [true, 'Title is required'], trim: true },
  description: { type: String, trim: true, default: '' },
  kind: { type: String, enum: ['file', 'link'], required: true },
  url: { type: String, trim: true, default: '' },
  fileName: { type: String, default: '' },
  fileOriginalName: { type: String, default: '' },
  fileSize: { type: Number, default: 0 },
  fileMime: { type: String, default: '' },
  subject: { type: Schema.Types.ObjectId, ref: 'Subject', default: null },
  uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  isShared: { type: Boolean, default: false },
  bookmarkedBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
}, { timestamps: true });

module.exports = model('Material', materialSchema);
