const express = require('express');
const Quiz = require('../models/Quiz');
const QuizAttempt = require('../models/QuizAttempt');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

// Student quiz history & performance summary
router.get('/attempts/my', async (req, res, next) => {
  try {
    const attempts = await QuizAttempt.find({ student: req.user._id })
      .populate({ path: 'quiz', select: 'title subject durationMinutes totalMarks showResultsImmediately', populate: { path: 'subject', select: 'name code' } })
      .sort('-submittedAt');

    const avgPercentage = attempts.length
      ? Math.round(attempts.reduce((s, a) => s + (a.percentage || 0), 0) / attempts.length)
      : 0;

    res.json({ attempts, avgPercentage });
  } catch (err) {
    next(err);
  }
});

// View a single attempt review
router.get('/attempts/:attemptId', async (req, res, next) => {
  try {
    const attempt = await QuizAttempt.findById(req.params.attemptId)
      .populate({ path: 'quiz', populate: { path: 'subject', select: 'name code' } })
      .populate('student', 'name email');

    if (!attempt) return res.status(404).json({ message: 'Quiz attempt not found.' });
    const isOwner = String(attempt.student?._id || attempt.student) === String(req.user._id);
    if (req.user.role !== 'admin' && !isOwner) {
      return res.status(403).json({ message: 'Access denied.' });
    }

    const canReview = req.user.role === 'admin' || attempt.quiz?.showResultsImmediately;
    const quizObj = attempt.quiz?.toObject ? attempt.quiz.toObject() : attempt.quiz;
    if (!canReview && quizObj?.questions) {
      quizObj.questions = quizObj.questions.map((q) => ({
        questionText: q.questionText,
        options: q.options,
        marks: q.marks,
      }));
    }

    res.json({
      ...attempt.toObject(),
      quiz: quizObj,
      canReview: Boolean(canReview),
    });
  } catch (err) {
    next(err);
  }
});

// List available quizzes (answers stripped for students)
router.get('/', async (req, res, next) => {
  try {
    const now = new Date();
    const filter = req.user.role === 'admin'
      ? {}
      : {
        isPublished: true,
        $and: [
          { $or: [{ availableFrom: null }, { availableFrom: { $lte: now } }] },
          { $or: [{ availableUntil: null }, { availableUntil: { $gte: now } }] },
        ],
      };

    const [quizzes, myAttempts] = await Promise.all([
      Quiz.find(filter).populate('subject', 'name code').sort('-createdAt'),
      QuizAttempt.find({ student: req.user._id }).sort('-submittedAt'),
    ]);

    const attemptsByQuiz = {};
    myAttempts.forEach((a) => {
      const qid = String(a.quiz);
      if (!attemptsByQuiz[qid]) attemptsByQuiz[qid] = [];
      attemptsByQuiz[qid].push(a);
    });

    const sanitized = quizzes.map((q) => {
      const obj = q.toObject();
      if (req.user.role !== 'admin') {
        obj.questions = (obj.questions || []).map((qn) => ({
          questionText: qn.questionText,
          options: qn.options,
          marks: qn.marks,
        }));
      }
      const list = attemptsByQuiz[String(q._id)] || [];
      return {
        ...obj,
        questionCount: obj.questions?.length || 0,
        attemptCount: list.length,
        bestScore: list.length ? Math.max(...list.map((a) => a.percentage || 0)) : null,
        latestAttemptId: list[0]?._id || null,
      };
    });

    res.json(sanitized);
  } catch (err) {
    next(err);
  }
});

// Get single quiz to start (strips correct answers for students)
router.get('/:id', async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id).populate('subject', 'name code');
    if (!quiz) return res.status(404).json({ message: 'Quiz not found.' });

    const now = new Date();
    if (req.user.role !== 'admin') {
      if (!quiz.isPublished) {
        return res.status(403).json({ message: 'This quiz is not currently available.' });
      }
      if (quiz.availableFrom && now < quiz.availableFrom) {
        return res.status(403).json({ message: 'This quiz has not opened yet.' });
      }
      if (quiz.availableUntil && now > quiz.availableUntil) {
        return res.status(403).json({ message: 'This quiz deadline has passed.' });
      }
    }

    const obj = quiz.toObject();
    if (req.user.role !== 'admin') {
      obj.questions = obj.questions.map((q) => ({
        questionText: q.questionText,
        options: q.options,
        marks: q.marks,
      }));
    }
    res.json(obj);
  } catch (err) {
    next(err);
  }
});

// Submit quiz answers & grade server-side
router.post('/:id/submit', async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id).populate('subject', 'name code');
    if (!quiz) return res.status(404).json({ message: 'Quiz not found.' });

    if (req.user.role !== 'admin' && !quiz.isPublished) {
      return res.status(403).json({ message: 'This quiz is not currently available.' });
    }

    const { answers = [], startedAt, timeTakenSeconds = 0, autoSubmitted = false } = req.body;
    const answerMap = new Map();
    if (Array.isArray(answers)) {
      answers.forEach((a) => {
        if (typeof a?.questionIndex === 'number') {
          answerMap.set(a.questionIndex, typeof a.selectedIndex === 'number' ? a.selectedIndex : -1);
        }
      });
    }

    let score = 0;
    let totalMarks = 0;
    const normalizedAnswers = quiz.questions.map((q, idx) => {
      const selected = answerMap.has(idx) ? answerMap.get(idx) : -1;
      const qMarks = Number(q.marks) || 1;
      totalMarks += qMarks;
      if (selected === q.correctOptionIndex) {
        score += qMarks;
      }
      return { questionIndex: idx, selectedIndex: selected };
    });

    const percentage = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0;
    const attempt = await QuizAttempt.create({
      quiz: quiz._id,
      student: req.user._id,
      answers: normalizedAnswers,
      score,
      totalMarks,
      percentage,
      startedAt: startedAt ? new Date(startedAt) : new Date(),
      submittedAt: new Date(),
      timeTakenSeconds: Math.max(0, Number(timeTakenSeconds) || 0),
      autoSubmitted: Boolean(autoSubmitted),
    });

    res.status(201).json({
      attemptId: attempt._id,
      showResultsImmediately: quiz.showResultsImmediately,
      score: quiz.showResultsImmediately ? score : null,
      totalMarks,
      percentage: quiz.showResultsImmediately ? percentage : null,
      message: quiz.showResultsImmediately
        ? `Quiz submitted! You scored ${score}/${totalMarks} (${percentage}%).`
        : 'Quiz submitted! Results will be shared by your administrator.',
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
