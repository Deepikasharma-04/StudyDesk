const express = require('express');
const CalendarEvent = require('../models/CalendarEvent');
const Assignment = require('../models/Assignment');
const Exam = require('../models/Exam');
const TimetableEntry = require('../models/TimetableEntry');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

router.get('/', async (req, res, next) => {
  try {
    const [events, assignments, exams, timetable] = await Promise.all([
      CalendarEvent.find({ user: req.user._id }).populate('subject', 'name code').sort('date'),
      Assignment.find({
        $or: [{ isShared: true }, { createdBy: null }, { createdBy: req.user._id }],
      }).populate('subject', 'name code'),
      Exam.find({ isShared: true }).populate('subject', 'name code'),
      TimetableEntry.find({
        $or: [{ isShared: true }, { user: req.user._id }],
      }).populate('subject', 'name code'),
    ]);

    res.json({ events, assignments, exams, timetable });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { title, type, date, startTime, endTime, subject, location, description } = req.body;
    if (!title?.trim() || !date) {
      return res.status(400).json({ message: 'Event title and date are required.' });
    }
    const doc = await CalendarEvent.create({
      user: req.user._id,
      title: title.trim(),
      type: type || 'study',
      date,
      startTime: startTime || '',
      endTime: endTime || '',
      subject: subject || null,
      location: location?.trim() || '',
      description: description?.trim() || '',
    });
    res.status(201).json(await doc.populate('subject', 'name code'));
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const { title, type, date, startTime, endTime, subject, location, description } = req.body;
    if (!title?.trim() || !date) {
      return res.status(400).json({ message: 'Event title and date are required.' });
    }
    const doc = await CalendarEvent.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      {
        title: title.trim(),
        type: type || 'study',
        date,
        startTime: startTime || '',
        endTime: endTime || '',
        subject: subject || null,
        location: location?.trim() || '',
        description: description?.trim() || '',
      },
      { new: true, runValidators: true }
    ).populate('subject', 'name code');
    if (!doc) return res.status(404).json({ message: 'Calendar event not found.' });
    res.json(doc);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const doc = await CalendarEvent.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!doc) return res.status(404).json({ message: 'Calendar event not found.' });
    res.json({ message: 'Event deleted.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
