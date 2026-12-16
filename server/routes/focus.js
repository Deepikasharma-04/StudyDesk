const express = require('express');
const StudySession = require('../models/StudySession');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

router.get('/', async (req, res, next) => {
  try {
    const sessions = await StudySession.find({ user: req.user._id })
      .populate('subject', 'name code')
      .sort('-completedAt')
      .limit(100);

    const todayStr = new Date().toISOString().slice(0, 10);
    const focusSessions = sessions.filter((s) => s.type === 'focus');
    const todayFocus = focusSessions.filter((s) => new Date(s.completedAt).toISOString().slice(0, 10) === todayStr);

    const totalMinutes = focusSessions.reduce((sum, s) => sum + (s.durationMinutes || 0), 0);
    const todayMinutes = todayFocus.reduce((sum, s) => sum + (s.durationMinutes || 0), 0);

    res.json({
      sessions,
      stats: {
        todayCount: todayFocus.length,
        todayMinutes,
        totalCount: focusSessions.length,
        totalMinutes,
        totalHours: Number((totalMinutes / 60).toFixed(1)),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { type = 'focus', durationMinutes, subject, notes } = req.body;
    const mins = Number(durationMinutes);
    if (!mins || mins < 1 || mins > 240) {
      return res.status(400).json({ message: 'Duration must be between 1 and 240 minutes.' });
    }
    const doc = await StudySession.create({
      user: req.user._id,
      type: ['focus', 'short', 'long'].includes(type) ? type : 'focus',
      durationMinutes: Math.round(mins),
      subject: subject || null,
      notes: String(notes || '').trim(),
      completedAt: new Date(),
    });
    res.status(201).json(await doc.populate('subject', 'name code'));
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const doc = await StudySession.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!doc) return res.status(404).json({ message: 'Focus session not found.' });
    res.json({ message: 'Session removed.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
