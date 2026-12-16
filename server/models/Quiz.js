const { Schema, model } = require('mongoose');

const questionSchema = new Schema({
  questionText: { type: String, required: true, trim: true },
  options: {
    type: [String],
    validate: {
      validator: (arr) => Array.isArray(arr) && arr.length >= 2 && arr.length <= 6,
      message: 'Each question must have 2 to 6 options.',
    },
    required: true,
  },
  correctOptionIndex: { type: Number, required: true, min: 0 },
  marks: { type: Number, default: 1, min: 1 },
}, { _id: false });

const quizSchema = new Schema({
  title: { type: String, required: [true, 'Quiz title is required'], trim: true },
  description: { type: String, trim: true, default: '' },
  subject: { type: Schema.Types.ObjectId, ref: 'Subject', required: [true, 'Subject is required'] },
  durationMinutes: { type: Number, required: true, min: 1, max: 180, default: 15 },
  totalMarks: { type: Number, default: 0 },
  passMarks: { type: Number, default: 0 },
  showResultsImmediately: { type: Boolean, default: true },
  isPublished: { type: Boolean, default: true },
  availableFrom: { type: Date, default: null },
  availableUntil: { type: Date, default: null },
  questions: {
    type: [questionSchema],
    validate: {
      validator: (arr) => Array.isArray(arr) && arr.length >= 1,
      message: 'A quiz must contain at least one question.',
    },
  },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
}, { timestamps: true });

quizSchema.pre('save', function calcTotalMarks(next) {
  if (Array.isArray(this.questions)) {
    this.totalMarks = this.questions.reduce((sum, q) => sum + (Number(q.marks) || 1), 0);
  }
  next();
});

module.exports = model('Quiz', quizSchema);
