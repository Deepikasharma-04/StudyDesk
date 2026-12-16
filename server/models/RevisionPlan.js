const { Schema, model } = require('mongoose');

const topicSchema = new Schema({
  title: { type: String, required: true, trim: true },
  done: { type: Boolean, default: false },
}, { _id: false });

const revisionPlanSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  exam: { type: Schema.Types.ObjectId, ref: 'Exam', default: null },
  subject: { type: Schema.Types.ObjectId, ref: 'Subject', default: null },
  title: { type: String, required: [true, 'Revision plan title is required'], trim: true },
  targetDate: { type: Date, default: null },
  status: { type: String, enum: ['Not Started', 'In Progress', 'Completed'], default: 'Not Started' },
  progress: { type: Number, default: 0, min: 0, max: 100 },
  notes: { type: String, trim: true, default: '' },
  topics: { type: [topicSchema], default: [] },
}, { timestamps: true });

revisionPlanSchema.pre('save', function syncProgress(next) {
  if (Array.isArray(this.topics) && this.topics.length > 0) {
    const done = this.topics.filter((t) => t.done).length;
    this.progress = Math.round((done / this.topics.length) * 100);
    if (this.progress === 100) this.status = 'Completed';
    else if (done > 0 && this.status === 'Not Started') this.status = 'In Progress';
  }
  next();
});

module.exports = model('RevisionPlan', revisionPlanSchema);
