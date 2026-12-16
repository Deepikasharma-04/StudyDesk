const express = require('express');
const Exam = require('../models/Exam');
const RevisionPlan = require('../models/RevisionPlan');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

router.get('/', async (req, res, next) => {
  try {
    const [exams, plans] = await Promise.all([
      Exam.find({ isShared: true }).populate('subject', 'name code').sort('examDate'),
      RevisionPlan.find({ user: req.user._id })
        .populate('subject', 'name code')
        .populate('exam', 'title examDate')
        .sort('targetDate'),
    ]);
    res.json({ exams, plans });
  } catch (err) {
    next(err);
  }
});

router.post('/plans', async (req, res, next) => {
  try {
    const { title, exam, subject, targetDate, status, notes, topics } = req.body;
    if (!title?.trim()) {
      return res.status(400).json({ message: 'Revision plan title is required.' });
    }
    const cleanTopics = Array.isArray(topics)
      ? topics.filter((t) => t?.title?.trim()).map((t) => ({ title: t.title.trim(), done: Boolean(t.done) }))
      : [];

    const doc = await RevisionPlan.create({
      user: req.user._id,
      exam: exam || null,
      subject: subject || null,
      title: title.trim(),
      targetDate: targetDate || null,
      status: status || 'Not Started',
      notes: String(notes || '').trim(),
      topics: cleanTopics,
    });
    const populated = await RevisionPlan.findById(doc._id)
      .populate('subject', 'name code')
      .populate('exam', 'title examDate');
    res.status(201).json(populated);
  } catch (err) {
    next(err);
  }
});

router.put('/plans/:id', async (req, res, next) => {
  try {
    const plan = await RevisionPlan.findOne({ _id: req.params.id, user: req.user._id });
    if (!plan) return res.status(404).json({ message: 'Revision plan not found.' });

    const { title, exam, subject, targetDate, status, progress, notes, topics } = req.body;
    if (title !== undefined) {
      if (!title.trim()) return res.status(400).json({ message: 'Title cannot be empty.' });
      plan.title = title.trim();
    }
    if (exam !== undefined) plan.exam = exam || null;
    if (subject !== undefined) plan.subject = subject || null;
    if (targetDate !== undefined) plan.targetDate = targetDate || null;
    if (status !== undefined) plan.status = status;
    if (progress !== undefined) plan.progress = Math.min(Math.max(Number(progress) || 0, 0), 100);
    if (notes !== undefined) plan.notes = String(notes).trim();
    if (Array.isArray(topics)) {
      plan.topics = topics.filter((t) => t?.title?.trim()).map((t) => ({ title: t.title.trim(), done: Boolean(t.done) }));
    }

    await plan.save();
    const populated = await RevisionPlan.findById(plan._id)
      .populate('subject', 'name code')
      .populate('exam', 'title examDate');
    res.json(populated);
  } catch (err) {
    next(err);
  }
});

router.delete('/plans/:id', async (req, res, next) => {
  try {
    const doc = await RevisionPlan.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!doc) return res.status(404).json({ message: 'Revision plan not found.' });
    res.json({ message: 'Revision plan deleted.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
