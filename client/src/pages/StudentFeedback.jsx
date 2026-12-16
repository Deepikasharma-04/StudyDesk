import { useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { useFeedback } from '../components/Feedback.jsx';

export default function StudentFeedback() {
  const { toast, confirm } = useFeedback();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState({ subject: '', category: 'General', message: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/feedback/my')
      .then((res) => setList(res.data))
      .catch(() => toast('Could not load your feedback.', 'danger'))
      .finally(() => setLoading(false));
  }, [toast]);

  const counts = useMemo(() => ({
    total: list.length,
    pending: list.filter((f) => f.status === 'Pending').length,
    reviewed: list.filter((f) => f.status === 'Reviewed').length,
  }), [list]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list
      .filter((f) => (filter === 'All' ? true : f.status === filter))
      .filter((f) => (!q ? true : `${f.subject} ${f.message} ${f.category}`.toLowerCase().includes(q)));
  }, [list, filter, search]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.subject.trim() || !form.message.trim()) {
      return toast('Subject and message are required.', 'danger');
    }
    setBusy(true);
    try {
      if (form._id) {
        const res = await api.put(`/feedback/${form._id}`, {
          subject: form.subject.trim(),
          category: form.category,
          message: form.message.trim(),
        });
        setList((prev) => prev.map((x) => (x._id === form._id ? res.data : x)));
        toast('Feedback updated.');
      } else {
        const res = await api.post('/feedback', {
          subject: form.subject.trim(),
          category: form.category,
          message: form.message.trim(),
        });
        setList((prev) => [res.data, ...prev]);
        toast('Feedback submitted. Thank you!');
      }
      setForm({ subject: '', category: 'General', message: '' });
    } catch (err) {
      toast(err.response?.data?.message || 'Could not save feedback.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(item) {
    const ok = await confirm(`Delete feedback "${item.subject}"?`);
    if (!ok) return;
    try {
      await api.delete(`/feedback/${item._id}`);
      setList((prev) => prev.filter((f) => f._id !== item._id));
      if (form._id === item._id) setForm({ subject: '', category: 'General', message: '' });
      toast('Feedback deleted.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not delete feedback.', 'danger');
    }
  }

  return (
    <div className="row g-3">
      <div className="col-lg-5">
        <form className="card card-body" onSubmit={handleSubmit} noValidate>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h2 className="h6 mb-0">{form._id ? 'Edit Pending Feedback' : 'Send Feedback to Admin'}</h2>
            {form._id && (
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm"
                onClick={() => setForm({ subject: '', category: 'General', message: '' })}
              >
                Cancel Edit
              </button>
            )}
          </div>
          <div className="mb-3">
            <label className="form-label small mb-1">Subject *</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g., Assignment deadline question"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
            />
          </div>
          <div className="mb-3">
            <label className="form-label small mb-1">Category</label>
            <select
              className="form-select"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              <option>General</option>
              <option>Course Content</option>
              <option>Assignment</option>
              <option>Technical Issue</option>
            </select>
          </div>
          <div className="mb-3">
            <label className="form-label small mb-1">Message *</label>
            <textarea
              rows={4}
              className="form-control"
              placeholder="Write your feedback or suggestion…"
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
            />
          </div>
          <button className="btn btn-primary btn-sm" disabled={busy}>
            {busy ? 'Saving…' : form._id ? 'Update Feedback' : 'Submit Feedback'}
          </button>
        </form>
      </div>

      <div className="col-lg-7">
        <div className="card card-body">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <h2 className="h6 mb-0">My Submitted Feedback</h2>
            <div className="btn-group btn-group-sm">
              {[
                ['All', counts.total],
                ['Pending', counts.pending],
                ['Reviewed', counts.reviewed],
              ].map(([key, cnt]) => (
                <button
                  key={key}
                  type="button"
                  className={`btn ${filter === key ? 'btn-primary' : 'btn-outline-secondary'}`}
                  onClick={() => setFilter(key)}
                >
                  {key} ({cnt})
                </button>
              ))}
            </div>
          </div>

          <input
            type="search"
            className="form-control form-control-sm mb-3"
            placeholder="Search your feedback…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          {loading ? (
            <div className="skeleton" />
          ) : visible.length === 0 ? (
            <p className="small text-secondary mb-0">
              {list.length === 0 ? 'You have not submitted any feedback yet.' : 'No feedback matches this filter.'}
            </p>
          ) : (
            <div className="d-grid gap-2">
              {visible.map((f) => (
                <div key={f._id} className="border rounded p-3">
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                    <div className="fw-medium small">{f.subject}</div>
                    <div>
                      <span className="pill me-1">{f.category}</span>
                      <span className={`badge bg-${f.status === 'Reviewed' ? 'success' : 'warning'}-subtle text-${f.status === 'Reviewed' ? 'success' : 'warning'}-emphasis`}>
                        {f.status}
                      </span>
                    </div>
                  </div>
                  <p className="small mb-2">{f.message}</p>
                  {f.adminNote && (
                    <div className="small p-2 rounded mb-2" style={{ background: 'var(--bs-primary-bg-subtle)', color: 'var(--bs-primary-text-emphasis)' }}>
                      <strong>Admin note:</strong> {f.adminNote}
                    </div>
                  )}
                  <div className="d-flex justify-content-between align-items-center">
                    <span className="small text-secondary">
                      Submitted on {new Date(f.createdAt).toLocaleDateString('en-IN')}
                    </span>
                    <div className="d-flex gap-2">
                      {f.status === 'Pending' && (
                        <button
                          className="btn btn-outline-secondary btn-sm"
                          onClick={() => setForm({ _id: f._id, subject: f.subject, category: f.category, message: f.message })}
                        >
                          Edit
                        </button>
                      )}
                      <button className="btn btn-outline-danger btn-sm" onClick={() => handleDelete(f)}>
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
