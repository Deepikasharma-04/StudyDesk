const crypto = require('crypto');
const { Schema, model } = require('mongoose');

const adminInvitationSchema = new Schema({
  codeHash: { type: String, required: true, unique: true },
  codeHint: { type: String, default: '' },
  email: { type: String, lowercase: true, trim: true, default: '' },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  expiresAt: { type: Date, required: true, index: true },
  usedAt: { type: Date, default: null },
  usedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  isRevoked: { type: Boolean, default: false },
}, { timestamps: true });

adminInvitationSchema.statics.hashCode = function hashCode(rawCode) {
  return crypto.createHash('sha256').update(String(rawCode || '').trim()).digest('hex');
};

adminInvitationSchema.statics.generateRawCode = function generateRawCode() {
  return `SD-ADM-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
};

module.exports = model('AdminInvitation', adminInvitationSchema);
