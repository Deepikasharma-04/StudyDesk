const fs = require('fs');
const express = require('express');
const Assignment = require('../models/Assignment');
const AssignmentSubmission = require('../models/AssignmentSubmission');
const { protect } = require('../middleware/auth');
const { uploadSubmission, getUploadPath, removeUploadedFile } = require('../middleware/upload');
const crud = require('../controllers/crud')(Assignment, 'subject', { mode: 'shared' });

const r = express.Router();
r.use(protect);

// Student's own submissions across assignments
r.get('/submissions/my', async (req, res, next) => {
  try {
    const list = await AssignmentSubmission.find({ student: req.user._id })
      .populate({ path: 'assignment', populate: { path: 'subject', select: 'name code' } })
      .populate('reviewedBy', 'name')
      .sort('-submittedAt');
    res.json(list);
  } catch (err) {
    next(err);
  }
});

// Download a submission file (owner student or admin)
r.get('/submissions/:subId/download', async (req, res, next) => {
  try {
    const sub = await AssignmentSubmission.findById(req.params.subId);
    if (!sub || !sub.fileName) {
      return res.status(404).json({ message: 'Submission file not found.' });
    }
    if (req.user.role !== 'admin' && String(sub.student) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Access denied.' });
    }
    const filePath = getUploadPath('submissions', sub.fileName);
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'File no longer exists on server.' });
    }
    res.download(filePath, sub.fileOriginalName || sub.fileName);
  } catch (err) {
    next(err);
  }
});

// Submit or resubmit an assignment (with optional file attachment)
r.post('/:id/submit', uploadSubmission.single('file'), async (req, res, next) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      if (req.file) removeUploadedFile('submissions', req.file.filename);
      return res.status(404).json({ message: 'Assignment not found.' });
    }

    const existing = await AssignmentSubmission.findOne({
      assignment: assignment._id,
      student: req.user._id,
    });

    const isLate = assignment.dueDate && new Date() > new Date(new Date(assignment.dueDate).setHours(23, 59, 59, 999));
    const nextStatus = isLate ? 'Late' : 'Submitted';
    const notes = String(req.body.notes || '').trim();

    if (!req.file && !notes && !existing?.fileName) {
      return res.status(400).json({ message: 'Please attach a file or add submission notes.' });
    }

    if (existing) {
      if (req.file && existing.fileName) {
        removeUploadedFile('submissions', existing.fileName);
      }
      if (req.file) {
        existing.fileName = req.file.filename;
        existing.fileOriginalName = req.file.originalname;
        existing.fileSize = req.file.size;
        existing.fileMime = req.file.mimetype;
      }
      existing.notes = notes;
      existing.status = nextStatus;
      existing.submittedAt = new Date();
      await existing.save();
      return res.json(existing);
    }

    const doc = await AssignmentSubmission.create({
      assignment: assignment._id,
      student: req.user._id,
      notes,
      fileName: req.file?.filename || '',
      fileOriginalName: req.file?.originalname || '',
      fileSize: req.file?.size || 0,
      fileMime: req.file?.mimetype || '',
      status: nextStatus,
      submittedAt: new Date(),
    });

    res.status(201).json(doc);
  } catch (err) {
    if (req.file) removeUploadedFile('submissions', req.file.filename);
    next(err);
  }
});

r.use(crud);
module.exports = r;
