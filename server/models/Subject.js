const { Schema, model } = require('mongoose');

module.exports = model('Subject', new Schema({
  name: { type: String, required: [true, 'Subject name is required'], trim: true },
  code: { type: String, required: [true, 'Subject code is required'], trim: true, unique: true },
  faculty: { type: String, trim: true },
  description: { type: String, trim: true },
  assignedStudents: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  isShared: { type: Boolean, default: true },
}, { timestamps: true }));
