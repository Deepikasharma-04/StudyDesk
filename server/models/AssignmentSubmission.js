const { Schema, model } = require('mongoose');

const assignmentSubmissionSchema = new Schema({
  assignment: { type: Schema.Types.ObjectId, ref: 'Assignment', required: true },
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  notes: { type: String, trim: true, default: '' },
  fileName: { type: String, default: '' },
  fileOriginalName: { type: String, default: '' },
  fileSize: { type: Number, default: 0 },
  fileMime: { type: String, default: '' },
  status: {
    type: String,
    enum: ['Pending', 'Submitted', 'Reviewed', 'Late'],
    default: 'Submitted',
  },
  submittedAt: { type: Date, default: Date.now },
  marks: { type: Number, min: 0, default: null },
  feedback: { type: String, trim: true, default: '' },
  reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  reviewedAt: { type: Date, default: null },
}, { timestamps: true });

assignmentSubmissionSchema.index({ assignment: 1, student: 1 }, { unique: true });

module.exports = model('AssignmentSubmission', assignmentSubmissionSchema);
