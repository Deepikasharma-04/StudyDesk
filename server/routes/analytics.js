const express = require('express');
const Subject = require('../models/Subject');
const Assignment = require('../models/Assignment');
const AssignmentSubmission = require('../models/AssignmentSubmission');
const QuizAttempt = require('../models/QuizAttempt');
const Attendance = require('../models/Attendance');
const StudyGoal = require('../models/StudyGoal');
const { protect } = require('../middleware/auth');
const { getStudentActivitySummary, toDayKey } = require('../utils/streaks');

const router = express.Router();
router.use(protect);

router.get('/student', async (req, res, next) => {
  try {
    const userId = req.user._id;
    const [
      activity,
      subjects,
      assignments,
      submissions,
      attempts,
      attendanceRecords,
      goals,
    ] = await Promise.all([
      getStudentActivitySummary(userId),
      Subject.find({ $or: [{ isShared: true }, { createdBy: userId }] }),
      Assignment.find({ $or: [{ isShared: true }, { createdBy: userId }] }).populate('subject', 'name code'),
      AssignmentSubmission.find({ student: userId }).populate('assignment', 'title subject maxMarks'),
      QuizAttempt.find({ student: userId }).populate({ path: 'quiz', select: 'title subject totalMarks', populate: { path: 'subject', select: 'name code' } }).sort('submittedAt'),
      Attendance.find({ student: userId }).populate('subject', 'name code'),
      StudyGoal.find({ user: userId }).sort('-createdAt'),
    ]);

    // 7-day study activity (focus minutes + completed tasks per day)
    const dailyStudy = [];
    for (let i = 6; i >= 0; i -= 1) {
      const date = new Date(Date.now() - i * 864e5);
      const key = toDayKey(date);
      const mins = activity.sessions
        .filter((s) => toDayKey(s.completedAt) === key)
        .reduce((sum, s) => sum + (s.durationMinutes || 0), 0);
      dailyStudy.push({
        date: key,
        label: date.toLocaleDateString('en-IN', { weekday: 'short' }),
        minutes: mins,
        hours: Number((mins / 60).toFixed(1)),
      });
    }

    // Subject-wise performance
    const subjectPerformance = subjects.map((sub) => {
      const subId = String(sub._id);
      const subAsgs = assignments.filter((a) => String(a.subject?._id || a.subject) === subId);
      const subAsgIds = new Set(subAsgs.map((a) => String(a._id)));
      const subSubs = submissions.filter((s) => subAsgIds.has(String(s.assignment?._id || s.assignment)));
      const subQuizzes = attempts.filter((q) => String(q.quiz?.subject?._id || q.quiz?.subject) === subId);
      const subAtt = attendanceRecords.filter((a) => String(a.subject?._id || a.subject) === subId);

      const quizAvg = subQuizzes.length
        ? Math.round(subQuizzes.reduce((sum, q) => sum + (q.percentage || 0), 0) / subQuizzes.length)
        : null;
      const attPct = subAtt.length
        ? Math.round((subAtt.filter((a) => a.status === 'Present').length / subAtt.length) * 100)
        : null;

      return {
        subjectId: sub._id,
        name: sub.name,
        code: sub.code,
        assignmentCount: subAsgs.length,
        submittedCount: subSubs.length,
        quizAvg,
        attendancePct: attPct,
      };
    });

    const attPresent = attendanceRecords.filter((a) => a.status === 'Present').length;
    const attendancePct = attendanceRecords.length ? Math.round((attPresent / attendanceRecords.length) * 100) : 0;

    res.json({
      overview: {
        totalFocusMinutes: activity.totalFocusMinutes,
        totalStudyHours: activity.totalStudyHours,
        focusSessionCount: activity.focusSessionCount,
        completedTasksCount: activity.completedTasksCount,
        totalTasksCount: activity.totalTasksCount,
        notesCount: activity.notesCount,
        assignmentsTotal: assignments.length,
        submissionsCount: submissions.length,
        reviewedSubmissions: submissions.filter((s) => s.status === 'Reviewed').length,
        quizAttemptsCount: activity.quizAttemptsCount,
        avgQuizPct: activity.avgQuizPct,
        attendancePct,
        currentStreak: activity.currentStreak,
        longestStreak: activity.longestStreak,
      },
      dailyStudy,
      quizTrend: attempts.slice(-10).map((a) => ({
        title: a.quiz?.title || 'Quiz',
        percentage: a.percentage,
        score: a.score,
        totalMarks: a.totalMarks,
        date: a.submittedAt,
      })),
      subjectPerformance,
      badges: activity.badges,
      goals,
    });
  } catch (err) {
    next(err);
  }
});

// Study Goals CRUD
router.get('/goals', async (req, res, next) => {
  try {
    const goals = await StudyGoal.find({ user: req.user._id }).sort('-createdAt');
    res.json(goals);
  } catch (err) {
    next(err);
  }
});

router.post('/goals', async (req, res, next) => {
  try {
    const { title, targetType, targetValue, currentValue, period, dueDate } = req.body;
    if (!title?.trim()) {
      return res.status(400).json({ message: 'Goal title is required.' });
    }
    const target = Math.max(1, Number(targetValue) || 1);
    const current = Math.max(0, Number(currentValue) || 0);
    const completed = current >= target;
    const doc = await StudyGoal.create({
      user: req.user._id,
      title: title.trim(),
      targetType: targetType || 'custom',
      targetValue: target,
      currentValue: current,
      period: period || 'milestone',
      dueDate: dueDate || null,
      completed,
      completedAt: completed ? new Date() : null,
    });
    res.status(201).json(doc);
  } catch (err) {
    next(err);
  }
});

router.put('/goals/:id', async (req, res, next) => {
  try {
    const goal = await StudyGoal.findOne({ _id: req.params.id, user: req.user._id });
    if (!goal) return res.status(404).json({ message: 'Goal not found.' });

    const { title, targetType, targetValue, currentValue, period, dueDate, completed } = req.body;
    if (title !== undefined) {
      if (!title.trim()) return res.status(400).json({ message: 'Title cannot be empty.' });
      goal.title = title.trim();
    }
    if (targetType !== undefined) goal.targetType = targetType;
    if (targetValue !== undefined) goal.targetValue = Math.max(1, Number(targetValue) || 1);
    if (currentValue !== undefined) goal.currentValue = Math.max(0, Number(currentValue) || 0);
    if (period !== undefined) goal.period = period;
    if (dueDate !== undefined) goal.dueDate = dueDate || null;

    if (completed !== undefined) {
      goal.completed = Boolean(completed);
      goal.completedAt = goal.completed ? (goal.completedAt || new Date()) : null;
      if (goal.completed && goal.currentValue < goal.targetValue) {
        goal.currentValue = goal.targetValue;
      }
    } else if (goal.currentValue >= goal.targetValue) {
      goal.completed = true;
      goal.completedAt = goal.completedAt || new Date();
    }

    await goal.save();
    res.json(goal);
  } catch (err) {
    next(err);
  }
});

router.delete('/goals/:id', async (req, res, next) => {
  try {
    const doc = await StudyGoal.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!doc) return res.status(404).json({ message: 'Goal not found.' });
    res.json({ message: 'Goal deleted.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
