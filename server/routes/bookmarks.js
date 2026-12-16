const express = require('express');
const Bookmark = require('../models/Bookmark');
const Note = require('../models/Note');
const Material = require('../models/Material');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

router.get('/', async (req, res, next) => {
  try {
    const [resources, notes, materials] = await Promise.all([
      Bookmark.find({ user: req.user._id }).populate('subject', 'name code').sort('-createdAt'),
      Note.find({ user: req.user._id, bookmarked: true }).populate('subject', 'name code').sort('-updatedAt'),
      Material.find({ bookmarkedBy: req.user._id }).populate('subject', 'name code').sort('-createdAt'),
    ]);

    res.json({ resources, notes, materials });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const { title, url, category, subject, notes } = req.body;
    if (!title?.trim() || !url?.trim()) {
      return res.status(400).json({ message: 'Title and URL are required.' });
    }
    if (!/^https?:\/\/\S+/i.test(url.trim())) {
      return res.status(400).json({ message: 'URL must start with http:// or https://.' });
    }
    const doc = await Bookmark.create({
      user: req.user._id,
      title: title.trim(),
      url: url.trim(),
      category: String(category || 'Resource').trim(),
      subject: subject || null,
      notes: String(notes || '').trim(),
    });
    res.status(201).json(await doc.populate('subject', 'name code'));
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const doc = await Bookmark.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!doc) return res.status(404).json({ message: 'Bookmark not found.' });
    res.json({ message: 'Bookmark removed.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
