const StudySession = require('../models/StudySession');
const Task = require('../models/Task');
const Note = require('../models/Note');
const QuizAttempt = require('../models/QuizAttempt');
const AssignmentSubmission = require('../models/AssignmentSubmission');

function toDayKey(date) {
  return new Date(date).toISOString().slice(0, 10);
}

function computeStreak(activeDaySet) {
  if (!activeDaySet.size) return { currentStreak: 0, longestStreak: 0 };

  const sorted = Array.from(activeDaySet).sort();
  let longest = 0;
  let run = 0;
  let prev = null;

  for (const day of sorted) {
    const curMs = new Date(day).getTime();
    if (prev !== null && curMs - prev === 864e5) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longest) longest = run;
    prev = curMs;
  }

  const today = toDayKey(new Date());
  const yesterday = toDayKey(Date.now() - 864e5);
  let current = 0;
  let cursor = activeDaySet.has(today) ? today : activeDaySet.has(yesterday) ? yesterday : null;

  while (cursor && activeDaySet.has(cursor)) {
    current += 1;
    cursor = toDayKey(new Date(cursor).getTime() - 864e5);
  }

  return { currentStreak: current, longestStreak: longest };
}

async function getStudentActivitySummary(userId) {
  const [sessions, tasks, notesCount, attempts, submissions] = await Promise.all([
    StudySession.find({ user: userId, type: 'focus' }).sort('-completedAt'),
    Task.find({ user: userId }),
    Note.countDocuments({ user: userId }),
    QuizAttempt.find({ student: userId }),
    AssignmentSubmission.find({ student: userId }),
  ]);

  const activeDays = new Set();
  let totalFocusMinutes = 0;
  sessions.forEach((s) => {
    totalFocusMinutes += s.durationMinutes || 0;
    if (s.completedAt) activeDays.add(toDayKey(s.completedAt));
  });

  const completedTasks = tasks.filter((t) => t.completed);
  completedTasks.forEach((t) => {
    activeDays.add(toDayKey(t.completedAt || t.updatedAt || t.createdAt));
  });

  attempts.forEach((a) => {
    if (a.submittedAt) activeDays.add(toDayKey(a.submittedAt));
  });

  submissions.forEach((sub) => {
    if (sub.submittedAt) activeDays.add(toDayKey(sub.submittedAt));
  });

  const { currentStreak, longestStreak } = computeStreak(activeDays);
  const avgQuizPct = attempts.length
    ? Math.round(attempts.reduce((sum, a) => sum + (a.percentage || 0), 0) / attempts.length)
    : 0;
  const maxQuizPct = attempts.length
    ? Math.max(...attempts.map((a) => a.percentage || 0))
    : 0;
  const onTimeSubmissions = submissions.filter((s) => s.status !== 'Late').length;

  const badges = [
    {
      id: 'first-sprint',
      title: 'First Focus Sprint',
      description: 'Complete your first Pomodoro focus session.',
      earned: sessions.length >= 1,
      progress: Math.min(sessions.length, 1),
      target: 1,
    },
    {
      id: 'deep-focus',
      title: 'Deep Focus Scholar',
      description: 'Accumulate 120 minutes of focused study.',
      earned: totalFocusMinutes >= 120,
      progress: Math.min(totalFocusMinutes, 120),
      target: 120,
    },
    {
      id: 'task-master',
      title: 'Task Finisher',
      description: 'Complete 5 study tasks.',
      earned: completedTasks.length >= 5,
      progress: Math.min(completedTasks.length, 5),
      target: 5,
    },
    {
      id: 'note-taker',
      title: 'Knowledge Builder',
      description: 'Create 3 digital study notes.',
      earned: notesCount >= 3,
      progress: Math.min(notesCount, 3),
      target: 3,
    },
    {
      id: 'quiz-ace',
      title: 'Quiz Ace',
      description: 'Score 80% or higher on a quiz.',
      earned: maxQuizPct >= 80,
      progress: Math.min(maxQuizPct, 80),
      target: 80,
    },
    {
      id: 'streak-3',
      title: '3-Day Study Streak',
      description: 'Maintain a 3-day consecutive study streak.',
      earned: longestStreak >= 3,
      progress: Math.min(longestStreak, 3),
      target: 3,
    },
    {
      id: 'punctual-pro',
      title: 'On-Time Submitter',
      description: 'Submit an assignment on time.',
      earned: onTimeSubmissions >= 1,
      progress: Math.min(onTimeSubmissions, 1),
      target: 1,
    },
  ];

  return {
    totalFocusMinutes,
    totalStudyHours: Number((totalFocusMinutes / 60).toFixed(1)),
    focusSessionCount: sessions.length,
    completedTasksCount: completedTasks.length,
    totalTasksCount: tasks.length,
    notesCount,
    quizAttemptsCount: attempts.length,
    avgQuizPct,
    submissionsCount: submissions.length,
    currentStreak,
    longestStreak,
    badges,
    sessions,
    activeDays: Array.from(activeDays),
  };
}

module.exports = { getStudentActivitySummary, toDayKey, computeStreak };
