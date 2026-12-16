import { useEffect, useMemo, useState } from 'react';
import api from '../../services/api';
import { useFeedback } from '../../components/Feedback.jsx';
import { Badge } from '../../components/ResourcePage.jsx';

const emptyAssignment = { title: '', subject: '', dueDate: '', priority: 'Medium', status: 'Pending', maxMarks: 100, description: '', assignedStudents: [] };

export default function AdminAssignments() {
  const { toast, confirm } = useFeedback();
  const [assignments, setAssignments] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  // Submissions review modal
  const [subModal, setSubModal] = useState(null); // { assignment, submissions }
  const [subLoading, setSubLoading] = useState(false);
  const [reviewForm, setReviewForm] = useState({}); // { [subId]: { marks, feedback, status } }

  const today = new Date().toISOString().slice(0, 10);

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const [aRes, sRes, stRes] = await Promise.all([
        api.get('/admin/assignments'),
        api.get('/admin/subjects'),
        api.get('/admin/users', { params: { role: 'student' } }),
      ]);
      setAssignments(aRes.data);
      setSubjects(sRes.data);
      setStudents(stRes.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load assignments.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const isOverdue = (a) => a.dueDate && a.dueDate.slice(0, 10) < today && a.status !== 'Completed';

  const counts = useMemo(() => ({
    all: assignments.length,
    pending: assignments.filter((a) => a.status !== 'Completed').length,
    completed: assignments.filter((a) => a.status === 'Completed').length,
    overdue: assignments.filter(isOverdue).length,
  }), [assignments, today]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assignments.filter((a) => {
      if (filter === 'Pending' && a.status === 'Completed') return false;
      if (filter === 'Completed' && a.status !== 'Completed') return false;
      if (filter === 'Overdue' && !isOverdue(a)) return false;
      if (q) {
        const text = `${a.title} ${a.subject?.name || ''} ${a.subject?.code || ''}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [assignments, filter, search, today]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.title.trim() || !form.subject || !form.dueDate) {
      return toast('Title, subject, and due date are required.', 'danger');
    }
    setBusy(true);
    try {
      const payload = {
        title: form.title.trim(),
        subject: form.subject,
        dueDate: form.dueDate,
        priority: form.priority,
        status: form.status,
        maxMarks: Number(form.maxMarks) || 100,
        description: form.description.trim(),
        assignedStudents: form.assignedStudents || [],
      };
      if (form._id) {
        const res = await api.put(`/admin/assignments/${form._id}`, payload);
        setAssignments((prev) => prev.map((a) => (a._id === form._id ? { ...a, ...res.data } : a)));
        toast('Assignment updated.');
      } else {
        const res = await api.post('/admin/assignments', payload);
        setAssignments((prev) => [res.data, ...prev]);
        toast('Assignment created & students notified.');
      }
      setForm(null);
    } catch (err) {
      toast(err.response?.data?.message || 'Could not save assignment.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(item) {
    const ok = await confirm(`Delete assignment "${item.title}"?`);
    if (!ok) return;
    try {
      await api.delete(`/admin/assignments/${item._id}`);
      setAssignments((prev) => prev.filter((a) => a._id !== item._id));
      toast('Assignment deleted.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not delete assignment.', 'danger');
    }
  }

  async function openSubmissions(assignment) {
    setSubLoading(true);
    setSubModal({ assignment, submissions: [] });
    try {
      const res = await api.get(`/admin/assignments/${assignment._id}/submissions`);
      setSubModal(res.data);
      const init = {};
      (res.data.submissions || []).forEach((s) => {
        init[s._id] = { marks: s.marks ?? '', feedback: s.feedback || '', status: 'Reviewed' };
      });
      setReviewForm(init);
    } catch {
      toast('Could not load submissions.', 'danger');
      setSubModal(null);
    } finally {
      setSubLoading(false);
    }
  }

  async function saveReview(sub) {
    const rf = reviewForm[sub._id] || {};
    try {
      const res = await api.patch(`/admin/submissions/${sub._id}/review`, {
        marks: rf.marks,
        feedback: rf.feedback,
        status: rf.status || 'Reviewed',
      });
      setSubModal((prev) => ({
        ...prev,
        submissions: prev.submissions.map((s) => (s._id === sub._id ? res.data : s)),
      }));
      loadAll();
      toast('Submission reviewed & marks saved.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not save review.', 'danger');
    }
  }

  async function downloadSubmittedFile(sub) {
    try {
      const res = await api.get(`/assignments/submissions/${sub._id}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = sub.fileOriginalName || sub.fileName || 'submission';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast('Could not download file.', 'danger');
    }
  }

  function toggleStudent(id) {
    setForm((f) => {
      const exists = f.assignedStudents.includes(id);
      return {
        ...f,
        assignedStudents: exists ? f.assignedStudents.filter((x) => x !== id) : [...f.assignedStudents, id],
      };
    });
  }

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 mb-3 align-items-center">
        <div className="btn-group btn-group-sm" role="group">
          {[
            ['All', counts.all],
            ['Pending', counts.pending],
            ['Completed', counts.completed],
            ['Overdue', counts.overdue],
          ].map(([key, count]) => (
            <button key={key} type="button" className={`btn ${filter === key ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setFilter(key)}>
              {key} ({count})
            </button>
          ))}
        </div>
        <input
          type="search"
          className="form-control form-control-sm"
          style={{ maxWidth: 220 }}
          placeholder="Search assignments"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button className="btn btn-primary btn-sm ms-auto" onClick={() => setForm({ ...emptyAssignment })}>
          + Add Assignment
        </button>
      </div>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      {form && (
        <form className="card card-body mb-3" onSubmit={handleSubmit} noValidate>
          <h2 className="h6 mb-3">{form._id ? 'Edit Assignment' : 'Create Assignment'}</h2>
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label small mb-1">Title *</label>
              <input className="form-control" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} autoFocus />
            </div>
            <div className="col-md-6">
              <label className="form-label small mb-1">Subject *</label>
              <select className="form-select" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
                <option value="">Select subject</option>
                {subjects.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.code})</option>)}
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label small mb-1">Due date *</label>
              <input type="date" className="form-control" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
            </div>
            <div className="col-md-3">
              <label className="form-label small mb-1">Priority</label>
              <select className="form-select" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label small mb-1">Status</label>
              <select className="form-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option>Pending</option>
                <option>In Progress</option>
                <option>Completed</option>
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label small mb-1">Max Marks</label>
              <input type="number" min={1} className="form-control" value={form.maxMarks} onChange={(e) => setForm({ ...form, maxMarks: Number(e.target.value) })} />
            </div>
            <div className="col-12">
              <label className="form-label small mb-1">Description</label>
              <textarea rows={2} className="form-control" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="col-12">
              <label className="form-label small mb-1">Assign to specific students (leave unchecked for all students)</label>
              <div className="border rounded p-2 d-flex flex-wrap gap-3" style={{ maxHeight: 120, overflowY: 'auto' }}>
                {students.map((st) => (
                  <label key={st._id} className="form-check small mb-0">
                    <input type="checkbox" className="form-check-input" checked={form.assignedStudents.includes(st._id)} onChange={() => toggleStudent(st._id)} />
                    <span className="form-check-label">{st.name}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-3 d-flex gap-2">
            <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Save Assignment'}</button>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="skeleton" />
      ) : filtered.length === 0 ? (
        <div className="empty">
          <div className="empty-ic">+</div>
          <h2 className="h6 mb-1">No assignments match this filter</h2>
          <p className="small text-secondary mb-3">Create a new assignment or switch filter tabs.</p>
          <button className="btn btn-primary btn-sm" onClick={() => setForm({ ...emptyAssignment })}>Add Assignment</button>
        </div>
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr className="small text-secondary">
                  <th>Title</th>
                  <th>Subject</th>
                  <th>Deadline</th>
                  <th>Priority</th>
                  <th>Submissions</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((a) => {
                  const overdue = isOverdue(a);
                  return (
                    <tr key={a._id}>
                      <td>
                        <div className="fw-medium">{a.title}</div>
                        <div className="small text-secondary">Max {a.maxMarks || 100} marks</div>
                      </td>
                      <td className="small text-secondary">{a.subject?.name || '—'}</td>
                      <td className="small">
                        {a.dueDate?.slice(0, 10)}
                        {overdue && <span className="badge bg-danger-subtle text-danger-emphasis ms-1">Overdue</span>}
                      </td>
                      <td><Badge v={a.priority} /></td>
                      <td>
                        <button className="btn btn-outline-primary btn-sm" onClick={() => openSubmissions(a)}>
                          Review ({a.submissionCount || 0})
                        </button>
                      </td>
                      <td className="text-end text-nowrap">
                        <button
                          className="btn btn-outline-secondary btn-sm me-1"
                          onClick={() => setForm({
                            _id: a._id,
                            title: a.title,
                            subject: a.subject?._id || a.subject || '',
                            dueDate: (a.dueDate || '').slice(0, 10),
                            priority: a.priority,
                            status: a.status,
                            maxMarks: a.maxMarks || 100,
                            description: a.description || '',
                            assignedStudents: (a.assignedStudents || []).map((x) => x._id || x),
                          })}
                        >
                          Edit
                        </button>
                        <button className="btn btn-outline-danger btn-sm" onClick={() => handleDelete(a)}>Delete</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subModal && (
        <div className="modal-back" onClick={() => setSubModal(null)}>
          <div className="card card-body" style={{ maxWidth: 740, width: '100%', maxHeight: '88vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-start mb-3">
              <div>
                <h2 className="h5 mb-0">Submissions: {subModal.assignment.title}</h2>
                <div className="small text-secondary">Max Marks: {subModal.assignment.maxMarks || 100}</div>
              </div>
              <button type="button" className="btn-close btn-sm" onClick={() => setSubModal(null)} />
            </div>

            {subLoading ? (
              <div className="py-4 text-center text-secondary small">Loading submissions…</div>
            ) : subModal.submissions.length === 0 ? (
              <p className="small text-secondary mb-0">No students have submitted work for this assignment yet.</p>
            ) : (
              <div className="d-grid gap-3">
                {subModal.submissions.map((sub) => {
                  const rf = reviewForm[sub._id] || { marks: '', feedback: '', status: 'Reviewed' };
                  return (
                    <div key={sub._id} className="border rounded p-3">
                      <div className="d-flex justify-content-between align-items-start mb-2">
                        <div>
                          <div className="fw-medium">{sub.student?.name} <span className="small text-secondary">({sub.student?.email})</span></div>
                          <div className="small text-secondary">Submitted {new Date(sub.submittedAt).toLocaleString('en-IN')}</div>
                        </div>
                        <span className={`badge bg-${sub.status === 'Reviewed' ? 'success' : sub.status === 'Late' ? 'danger' : 'primary'}-subtle text-${sub.status === 'Reviewed' ? 'success' : sub.status === 'Late' ? 'danger' : 'primary'}-emphasis`}>
                          {sub.status}
                        </span>
                      </div>

                      {sub.notes && <div className="small mb-2"><strong>Notes:</strong> {sub.notes}</div>}
                      {sub.fileName && (
                        <button type="button" className="btn btn-outline-secondary btn-sm mb-2" onClick={() => downloadSubmittedFile(sub)}>
                          Download {sub.fileOriginalName || 'Attachment'}
                        </button>
                      )}

                      <div className="row g-2 align-items-end border-top pt-2 mt-1">
                        <div className="col-md-2">
                          <label className="form-label small mb-1">Marks</label>
                          <input
                            type="number"
                            min={0}
                            max={subModal.assignment.maxMarks || 100}
                            className="form-control form-control-sm"
                            value={rf.marks}
                            onChange={(e) => setReviewForm((prev) => ({ ...prev, [sub._id]: { ...rf, marks: e.target.value } }))}
                          />
                        </div>
                        <div className="col-md-3">
                          <label className="form-label small mb-1">Status</label>
                          <select
                            className="form-select form-select-sm"
                            value={rf.status}
                            onChange={(e) => setReviewForm((prev) => ({ ...prev, [sub._id]: { ...rf, status: e.target.value } }))}
                          >
                            <option value="Reviewed">Reviewed</option>
                            <option value="Submitted">Submitted</option>
                            <option value="Late">Late</option>
                          </select>
                        </div>
                        <div className="col-md-5">
                          <label className="form-label small mb-1">Feedback</label>
                          <input
                            className="form-control form-control-sm"
                            placeholder="Add feedback for student..."
                            value={rf.feedback}
                            onChange={(e) => setReviewForm((prev) => ({ ...prev, [sub._id]: { ...rf, feedback: e.target.value } }))}
                          />
                        </div>
                        <div className="col-md-2">
                          <button type="button" className="btn btn-primary btn-sm w-100" onClick={() => saveReview(sub)}>
                            Save
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
