const { Schema, model } = require('mongoose');

const quizAttemptSchema = new Schema({
  quiz: { type: Schema.Types.ObjectId, ref: 'Quiz', required: true, index: true },
  student: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  answers: [{
    questionIndex: { type: Number, required: true },
    selectedIndex: { type: Number, default: -1 },
  }],
  score: { type: Number, required: true, default: 0 },
  totalMarks: { type: Number, required: true, default: 0 },
  percentage: { type: Number, required: true, default: 0 },
  startedAt: { type: Date, default: Date.now },
  submittedAt: { type: Date, default: Date.now },
  timeTakenSeconds: { type: Number, default: 0 },
  autoSubmitted: { type: Boolean, default: false },
}, { timestamps: true });

module.exports = model('QuizAttempt', quizAttemptSchema);
