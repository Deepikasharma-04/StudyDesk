const fs = require('fs');
const express = require('express');
const Material = require('../models/Material');
const { protect } = require('../middleware/auth');
const { uploadMaterial, getUploadPath, removeUploadedFile } = require('../middleware/upload');
const { notifyStudents } = require('../utils/notifications');

const router = express.Router();
router.use(protect);

router.get('/', async (req, res, next) => {
  try {
    const { subject = '', kind = '', search = '', bookmarked = '' } = req.query;
    const filter = req.user.role === 'admin'
      ? {}
      : { $or: [{ isShared: true }, { uploadedBy: req.user._id }] };

    const query = { ...filter };
    if (subject) query.subject = subject;
    if (kind && ['file', 'link'].includes(kind)) query.kind = kind;
    if (bookmarked === 'true') query.bookmarkedBy = req.user._id;
    if (search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$and = [filter, { $or: [{ title: rx }, { description: rx }, { fileOriginalName: rx }] }];
    }

    const items = await Material.find(query)
      .populate('subject', 'name code')
      .populate('uploadedBy', 'name role')
      .sort('-createdAt');

    const enriched = items.map((m) => ({
      ...m.toObject(),
      isBookmarked: (m.bookmarkedBy || []).some((id) => String(id) === String(req.user._id)),
      canDelete: req.user.role === 'admin' || String(m.uploadedBy?._id || m.uploadedBy) === String(req.user._id),
    }));

    res.json(enriched);
  } catch (err) {
    next(err);
  }
});

router.post('/', uploadMaterial.single('file'), async (req, res, next) => {
  try {
    const { title, description = '', kind, url = '', subject = '' } = req.body;
    const resolvedKind = req.file ? 'file' : (kind || 'link');

    if (!title?.trim()) {
      if (req.file) removeUploadedFile('materials', req.file.filename);
      return res.status(400).json({ message: 'Material title is required.' });
    }

    if (resolvedKind === 'file' && !req.file) {
      return res.status(400).json({ message: 'Please select a file to upload.' });
    }

    if (resolvedKind === 'link') {
      const cleanUrl = String(url || '').trim();
      if (!/^https?:\/\/\S+/i.test(cleanUrl)) {
        return res.status(400).json({ message: 'Please provide a valid http:// or https:// link.' });
      }
    }

    const isAdmin = req.user.role === 'admin';
    const doc = await Material.create({
      title: title.trim(),
      description: String(description).trim(),
      kind: resolvedKind,
      url: resolvedKind === 'link' ? String(url).trim() : '',
      fileName: req.file?.filename || '',
      fileOriginalName: req.file?.originalname || '',
      fileSize: req.file?.size || 0,
      fileMime: req.file?.mimetype || '',
      subject: subject || null,
      uploadedBy: req.user._id,
      isShared: isAdmin,
    });

    if (isAdmin) {
      await notifyStudents({
        type: 'material',
        title: `New study material: ${doc.title}`,
        message: 'A new learning resource has been added to the Study Materials library.',
        link: '/materials',
        relatedId: doc._id,
      });
    }

    const populated = await Material.findById(doc._id)
      .populate('subject', 'name code')
      .populate('uploadedBy', 'name role');

    res.status(201).json({
      ...populated.toObject(),
      isBookmarked: false,
      canDelete: true,
    });
  } catch (err) {
    if (req.file) removeUploadedFile('materials', req.file.filename);
    next(err);
  }
});

router.get('/:id/download', async (req, res, next) => {
  try {
    const doc = await Material.findById(req.params.id);
    if (!doc || doc.kind !== 'file' || !doc.fileName) {
      return res.status(404).json({ message: 'Material file not found.' });
    }
    if (req.user.role !== 'admin' && !doc.isShared && String(doc.uploadedBy) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Access denied.' });
    }
    const filePath = getUploadPath('materials', doc.fileName);
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'Uploaded file is missing on server.' });
    }
    res.download(filePath, doc.fileOriginalName || doc.fileName);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/bookmark', async (req, res, next) => {
  try {
    const doc = await Material.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Material not found.' });
    if (req.user.role !== 'admin' && !doc.isShared && String(doc.uploadedBy) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Access denied.' });
    }
    const idx = doc.bookmarkedBy.findIndex((id) => String(id) === String(req.user._id));
    if (idx >= 0) {
      doc.bookmarkedBy.splice(idx, 1);
    } else {
      doc.bookmarkedBy.push(req.user._id);
    }
    await doc.save();
    res.json({ isBookmarked: idx < 0 });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const doc = await Material.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Material not found.' });
    if (req.user.role !== 'admin' && String(doc.uploadedBy) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only delete materials you uploaded.' });
    }
    if (doc.fileName) {
      removeUploadedFile('materials', doc.fileName);
    }
    await Material.findByIdAndDelete(doc._id);
    res.json({ message: 'Material deleted.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
