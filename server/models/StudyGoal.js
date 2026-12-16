const { Schema, model } = require('mongoose');

const studyGoalSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: [true, 'Goal title is required'], trim: true },
  targetType: {
    type: String,
    enum: ['tasks', 'hours', 'quizzes', 'custom'],
    default: 'custom',
  },
  targetValue: { type: Number, required: true, min: 1, default: 1 },
  currentValue: { type: Number, default: 0, min: 0 },
  period: { type: String, enum: ['daily', 'weekly', 'milestone'], default: 'milestone' },
  dueDate: { type: Date, default: null },
  completed: { type: Boolean, default: false },
  completedAt: { type: Date, default: null },
}, { timestamps: true });

module.exports = model('StudyGoal', studyGoalSchema);
