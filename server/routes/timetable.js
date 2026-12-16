const express = require('express');
const TimetableEntry = require('../models/TimetableEntry');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

const DAY_ORDER = {
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
  Sunday: 7,
};

router.get('/', async (req, res, next) => {
  try {
    const filter = req.user.role === 'admin'
      ? { isShared: true }
      : { $or: [{ isShared: true }, { user: req.user._id }] };

    const items = await TimetableEntry.find(filter)
      .populate('subject', 'name code faculty')
      .lean();

    items.sort((a, b) => {
      const d = (DAY_ORDER[a.dayOfWeek] || 9) - (DAY_ORDER[b.dayOfWeek] || 9);
      return d !== 0 ? d : String(a.startTime).localeCompare(String(b.startTime));
    });

    res.json(items);
  } catch (err) {
    next(err);
  }
});

// Student creates a personal study session (or admin creates a class entry)
router.post('/', async (req, res, next) => {
  try {
    const { subject, title, teacher, dayOfWeek, startTime, endTime, classroom, entryType } = req.body;
    if (!dayOfWeek || !startTime || !endTime) {
      return res.status(400).json({ message: 'Day, start time, and end time are required.' });
    }
    const isAdmin = req.user.role === 'admin';
    const doc = await TimetableEntry.create({
      subject: subject || null,
      title: String(title || '').trim(),
      teacher: String(teacher || '').trim(),
      dayOfWeek,
      startTime: String(startTime).trim(),
      endTime: String(endTime).trim(),
      classroom: String(classroom || '').trim(),
      entryType: isAdmin ? (entryType || 'class') : 'study',
      isShared: isAdmin,
      user: isAdmin ? null : req.user._id,
      createdBy: req.user._id,
    });
    res.status(201).json(await doc.populate('subject', 'name code faculty'));
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const existing = await TimetableEntry.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Timetable entry not found.' });
    if (req.user.role !== 'admin' && String(existing.user) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only edit your own personal study sessions.' });
    }

    const { subject, title, teacher, dayOfWeek, startTime, endTime, classroom, entryType } = req.body;
    if (!dayOfWeek || !startTime || !endTime) {
      return res.status(400).json({ message: 'Day, start time, and end time are required.' });
    }
    existing.subject = subject || null;
    existing.title = String(title || '').trim();
    existing.teacher = String(teacher || '').trim();
    existing.dayOfWeek = dayOfWeek;
    existing.startTime = String(startTime).trim();
    existing.endTime = String(endTime).trim();
    existing.classroom = String(classroom || '').trim();
    if (req.user.role === 'admin' && entryType) existing.entryType = entryType;

    await existing.save();
    res.json(await existing.populate('subject', 'name code faculty'));
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const existing = await TimetableEntry.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Timetable entry not found.' });
    if (req.user.role !== 'admin' && String(existing.user) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only delete your own personal study sessions.' });
    }
    await TimetableEntry.findByIdAndDelete(existing._id);
    res.json({ message: 'Timetable entry deleted.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
