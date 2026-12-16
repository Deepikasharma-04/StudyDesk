const express = require('express');
const Notification = require('../models/Notification');
const Assignment = require('../models/Assignment');
const Exam = require('../models/Exam');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

async function syncUpcomingReminders(user) {
  if (!user || user.role !== 'student') return;
  const now = new Date();
  const in48h = new Date(Date.now() + 48 * 3600 * 1000);
  const in72h = new Date(Date.now() + 72 * 3600 * 1000);

  if (!user.notificationPrefs || user.notificationPrefs.assignments !== false) {
    const dueSoon = await Assignment.find({
      isShared: true,
      status: { $ne: 'Completed' },
      dueDate: { $gte: now, $lte: in48h },
    }).select('title dueDate');

    for (const a of dueSoon) {
      const key = `due-${a._id}`;
      const exists = await Notification.exists({ user: user._id, relatedId: key });
      if (!exists) {
        await Notification.create({
          user: user._id,
          type: 'assignment',
          title: `Deadline approaching: ${a.title}`,
          message: `Due on ${new Date(a.dueDate).toLocaleDateString('en-IN')}.`,
          link: '/assignments',
          relatedId: key,
        });
      }
    }
  }

  if (!user.notificationPrefs || user.notificationPrefs.exams !== false) {
    const examsSoon = await Exam.find({
      isShared: true,
      examDate: { $gte: now, $lte: in72h },
    }).select('title examDate');

    for (const ex of examsSoon) {
      const key = `exam-${ex._id}`;
      const exists = await Notification.exists({ user: user._id, relatedId: key });
      if (!exists) {
        await Notification.create({
          user: user._id,
          type: 'exam',
          title: `Upcoming exam: ${ex.title}`,
          message: `Scheduled for ${new Date(ex.examDate).toLocaleDateString('en-IN')}.`,
          link: '/exams',
          relatedId: key,
        });
      }
    }
  }
}

router.get('/', async (req, res, next) => {
  try {
    await syncUpcomingReminders(req.user);
    const items = await Notification.find({ user: req.user._id }).sort('-createdAt').limit(80);
    const unreadCount = items.filter((n) => !n.isRead).length;
    res.json({ notifications: items, unreadCount });
  } catch (err) {
    next(err);
  }
});

router.patch('/read-all', async (req, res, next) => {
  try {
    await Notification.updateMany({ user: req.user._id, isRead: false }, { isRead: true });
    res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/read', async (req, res, next) => {
  try {
    const doc = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { isRead: true },
      { new: true }
    );
    if (!doc) return res.status(404).json({ message: 'Notification not found.' });
    res.json(doc);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const doc = await Notification.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!doc) return res.status(404).json({ message: 'Notification not found.' });
    res.json({ message: 'Notification removed.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
