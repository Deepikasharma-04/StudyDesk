const express = require('express');
const Feedback = require('../models/Feedback');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// Student submits new feedback
router.post('/', protect, authorize('student'), async (req, res, next) => {
  try {
    const { subject, category, message } = req.body;
    if (!subject?.trim() || !message?.trim()) {
      return res.status(400).json({ message: 'Subject and message are required.' });
    }
    const doc = await Feedback.create({
      student: req.user._id,
      subject: subject.trim(),
      category: category || 'General',
      message: message.trim(),
      status: 'Pending',
    });
    res.status(201).json(doc);
  } catch (err) {
    next(err);
  }
});

// Student views only their own submitted feedback
router.get('/my', protect, authorize('student'), async (req, res, next) => {
  try {
    const items = await Feedback.find({ student: req.user._id }).sort('-createdAt');
    res.json(items);
  } catch (err) {
    next(err);
  }
});

// Student updates their own pending feedback
router.put('/:id', protect, authorize('student'), async (req, res, next) => {
  try {
    const doc = await Feedback.findOne({ _id: req.params.id, student: req.user._id });
    if (!doc) return res.status(404).json({ message: 'Feedback not found.' });
    if (doc.status === 'Reviewed') {
      return res.status(400).json({ message: 'Reviewed feedback cannot be edited.' });
    }
    const { subject, category, message } = req.body;
    if (!subject?.trim() || !message?.trim()) {
      return res.status(400).json({ message: 'Subject and message are required.' });
    }
    doc.subject = subject.trim();
    if (category) doc.category = category;
    doc.message = message.trim();
    await doc.save();
    res.json(doc);
  } catch (err) {
    next(err);
  }
});

// Student deletes their own feedback
router.delete('/:id', protect, authorize('student'), async (req, res, next) => {
  try {
    const doc = await Feedback.findOneAndDelete({ _id: req.params.id, student: req.user._id });
    if (!doc) return res.status(404).json({ message: 'Feedback not found.' });
    res.json({ message: 'Feedback deleted.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
