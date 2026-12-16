const express = require('express');
const Announcement = require('../models/Announcement');
const { protect, authorize } = require('../middleware/auth');
const { notifyStudents } = require('../utils/notifications');

const router = express.Router();

// Students and admins can view announcements (filtered by targetStudents for students)
router.get('/', protect, async (req, res, next) => {
  try {
    const query = req.user.role === 'admin'
      ? {}
      : {
        $or: [
          { targetStudents: { $exists: false } },
          { targetStudents: { $size: 0 } },
          { targetStudents: req.user._id },
        ],
      };
    const items = await Announcement.find(query)
      .populate('createdBy', 'name')
      .populate('targetStudents', 'name email')
      .sort('-createdAt');
    res.json(items);
  } catch (err) {
    next(err);
  }
});

// Admin-only create/update/delete
router.post('/', protect, authorize('admin'), async (req, res, next) => {
  try {
    const { title, message, priority, targetStudents } = req.body;
    if (!title?.trim() || !message?.trim()) {
      return res.status(400).json({ message: 'Title and message are required.' });
    }
    const targets = Array.isArray(targetStudents) ? targetStudents.filter(Boolean) : [];
    const doc = await Announcement.create({
      title: title.trim(),
      message: message.trim(),
      priority: priority || 'Normal',
      targetStudents: targets,
      createdBy: req.user._id,
    });
    await notifyStudents({
      studentIds: targets.length ? targets : null,
      type: 'announcement',
      title: `Announcement: ${doc.title}`,
      message: doc.message.slice(0, 140),
      link: '/notifications',
      relatedId: doc._id,
    });
    res.status(201).json(await doc.populate('createdBy', 'name'));
  } catch (err) {
    next(err);
  }
});

router.put('/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    const { title, message, priority, targetStudents } = req.body;
    if (!title?.trim() || !message?.trim()) {
      return res.status(400).json({ message: 'Title and message are required.' });
    }
    const targets = Array.isArray(targetStudents) ? targetStudents.filter(Boolean) : [];
    const doc = await Announcement.findByIdAndUpdate(
      req.params.id,
      {
        title: title.trim(),
        message: message.trim(),
        priority: priority || 'Normal',
        targetStudents: targets,
      },
      { new: true, runValidators: true }
    ).populate('createdBy', 'name');
    if (!doc) return res.status(404).json({ message: 'Announcement not found.' });
    res.json(doc);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', protect, authorize('admin'), async (req, res, next) => {
  try {
    const doc = await Announcement.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Announcement not found.' });
    res.json({ message: 'Announcement deleted.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
