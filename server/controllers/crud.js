// Builds a CRUD router with optional ownership/sharing rules.
const express = require('express');
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = (Model, pop, opts = {}) => {
  const { mode = 'private' } = opts; // 'private' (user field) | 'shared' (isShared + createdBy)
  const P = (q) => (pop ? q.populate(pop) : q);
  const notFound = (res) => res.status(404).json({ message: 'Record not found' });
  const forbidden = (res) => res.status(403).json({ message: 'You do not have permission to modify this record' });

  const listFilter = (user) => {
    if (!user || user.role === 'admin') return {};
    if (mode === 'shared') {
      return {
        $and: [
          {
            $or: [
              { isShared: true },
              { createdBy: null },
              { createdBy: { $exists: false } },
              { createdBy: user._id },
            ],
          },
          {
            $or: [
              { assignedStudents: { $exists: false } },
              { assignedStudents: { $size: 0 } },
              { assignedStudents: user._id },
              { createdBy: user._id },
            ],
          },
        ],
      };
    }
    return {
      $or: [
        { user: user._id },
        { user: null },
        { user: { $exists: false } },
      ],
    };
  };

  const canRead = (doc, user) => {
    if (!user || user.role === 'admin') return true;
    if (mode === 'shared') {
      if (Array.isArray(doc.assignedStudents) && doc.assignedStudents.length > 0) {
        const isAssigned = doc.assignedStudents.some((id) => String(id) === String(user._id));
        if (!isAssigned && String(doc.createdBy) !== String(user._id)) return false;
      }
      if (doc.isShared || !doc.createdBy) return true;
      return String(doc.createdBy) === String(user._id);
    }
    if (!doc.user) return true;
    return String(doc.user) === String(user._id);
  };

  const isOwnerOrLegacy = (doc, user) => {
    if (!user || user.role === 'admin') return true;
    if (mode === 'shared') {
      return !doc.createdBy || String(doc.createdBy) === String(user._id);
    }
    return !doc.user || String(doc.user) === String(user._id);
  };

  const isOnlyAssignmentStatusChange = (doc, body) => {
    if (Model.modelName !== 'Assignment' || body?.status === undefined) return false;
    if (body.title !== undefined && body.title !== doc.title) return false;
    if (body.priority !== undefined && body.priority !== doc.priority) return false;
    if (body.description !== undefined && (body.description || '') !== (doc.description || '')) return false;
    if (body.subject !== undefined && String(body.subject?._id || body.subject) !== String(doc.subject)) return false;
    if (body.dueDate !== undefined) {
      const nextDate = String(body.dueDate).slice(0, 10);
      const currDate = doc.dueDate ? doc.dueDate.toISOString().slice(0, 10) : '';
      if (nextDate !== currDate) return false;
    }
    return true;
  };

  const r = express.Router();

  r.route('/')
    .get(wrap(async (req, res) => {
      const rows = await P(Model.find(listFilter(req.user)).sort('-createdAt'));
      res.json(rows);
    }))
    .post(wrap(async (req, res) => {
      const payload = { ...req.body };
      delete payload.user;
      delete payload.createdBy;
      delete payload.isShared;

      if (mode === 'shared') {
        payload.createdBy = req.user._id;
        payload.isShared = req.user.role === 'admin';
      } else {
        payload.user = req.user._id;
      }
      if (Model.modelName === 'Task' && payload.completed && !payload.completedAt) {
        payload.completedAt = new Date();
      }
      if (payload.subject === '') delete payload.subject;

      const doc = await Model.create(payload);
      res.status(201).json(pop ? await doc.populate(pop) : doc);
    }));

  r.route('/:id')
    .get(wrap(async (req, res) => {
      const d = await P(Model.findById(req.params.id));
      if (!d) return notFound(res);
      if (!canRead(d, req.user)) return forbidden(res);
      res.json(d);
    }))
    .put(wrap(async (req, res) => {
      const existing = await Model.findById(req.params.id);
      if (!existing) return notFound(res);

      const ownerOrLegacy = isOwnerOrLegacy(existing, req.user);
      const statusToggleOnly = !ownerOrLegacy && isOnlyAssignmentStatusChange(existing, req.body);

      if (!ownerOrLegacy && !statusToggleOnly) {
        return forbidden(res);
      }

      if (statusToggleOnly) {
        const d = await P(Model.findByIdAndUpdate(
          req.params.id,
          { status: req.body.status },
          { new: true, runValidators: true }
        ));
        return res.json(d);
      }

      const updates = { ...req.body };
      delete updates.user;
      delete updates.createdBy;
      delete updates.isShared;
      if (updates.subject === '') updates.subject = null;
      if (Model.modelName === 'Task' && updates.completed !== undefined) {
        updates.completedAt = updates.completed ? (existing.completedAt || new Date()) : null;
      }

      const d = await P(Model.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true }));
      res.json(d);
    }))
    .delete(wrap(async (req, res) => {
      const existing = await Model.findById(req.params.id);
      if (!existing) return notFound(res);
      if (!isOwnerOrLegacy(existing, req.user)) {
        return forbidden(res);
      }
      await Model.findByIdAndDelete(req.params.id);
      res.json({ message: 'Deleted' });
    }));

  return r;
};
