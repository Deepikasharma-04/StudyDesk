import { useEffect, useState } from 'react';
import api from '../../services/api';
import { useFeedback } from '../../components/Feedback.jsx';

const emptyAnnouncement = { title: '', priority: 'Normal', message: '', targetStudents: [] };
const P_TONE = { Normal: 'secondary', Important: 'warning', Urgent: 'danger' };

export default function AdminAnnouncements() {
  const { toast, confirm } = useFeedback();
  const [items, setItems] = useState([]);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  async function loadAnnouncements() {
    setLoading(true);
    setError('');
    try {
      const [anRes, stRes] = await Promise.all([
        api.get('/admin/announcements'),
        api.get('/admin/users', { params: { role: 'student' } }),
      ]);
      setItems(anRes.data);
      setStudents(stRes.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load announcements.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAnnouncements();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.title.trim() || !form.message.trim()) {
      return toast('Title and message are required.', 'danger');
    }
    setBusy(true);
    try {
      const payload = {
        title: form.title.trim(),
        priority: form.priority,
        message: form.message.trim(),
        targetStudents: form.targetStudents || [],
      };
      if (form._id) {
        const res = await api.put(`/admin/announcements/${form._id}`, payload);
        setItems((prev) => prev.map((x) => (x._id === form._id ? res.data : x)));
        toast('Announcement updated.');
      } else {
        const res = await api.post('/admin/announcements', payload);
        setItems((prev) => [res.data, ...prev]);
        toast('Announcement published & students notified.');
      }
      setForm(null);
    } catch (err) {
      toast(err.response?.data?.message || 'Could not save announcement.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(item) {
    const ok = await confirm(`Delete announcement "${item.title}"?`);
    if (!ok) return;
    try {
      await api.delete(`/admin/announcements/${item._id}`);
      setItems((prev) => prev.filter((x) => x._id !== item._id));
      toast('Announcement deleted.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not delete announcement.', 'danger');
    }
  }

  function toggleStudent(id) {
    setForm((f) => {
      const exists = f.targetStudents.includes(id);
      return {
        ...f,
        targetStudents: exists ? f.targetStudents.filter((x) => x !== id) : [...f.targetStudents, id],
      };
    });
  }

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <p className="text-secondary small mb-0">Publish announcements to all students or targeted recipients.</p>
        <button className="btn btn-primary btn-sm" onClick={() => setForm({ ...emptyAnnouncement })}>
          + New Announcement
        </button>
      </div>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      {form && (
        <form className="card card-body mb-3" onSubmit={handleSubmit} noValidate>
          <h2 className="h6 mb-3">{form._id ? 'Edit Announcement' : 'Create Announcement'}</h2>
          <div className="row g-3">
            <div className="col-md-8">
              <label className="form-label small mb-1">Title *</label>
              <input className="form-control" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} autoFocus />
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Priority</label>
              <select className="form-select" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option>Normal</option>
                <option>Important</option>
                <option>Urgent</option>
              </select>
            </div>
            <div className="col-12">
              <label className="form-label small mb-1">Message *</label>
              <textarea rows={3} className="form-control" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
            </div>
            <div className="col-12">
              <label className="form-label small mb-1">Target specific students (leave unchecked to broadcast to all students)</label>
              <div className="border rounded p-2 d-flex flex-wrap gap-3" style={{ maxHeight: 120, overflowY: 'auto' }}>
                {students.map((st) => (
                  <label key={st._id} className="form-check small mb-0">
                    <input type="checkbox" className="form-check-input" checked={form.targetStudents.includes(st._id)} onChange={() => toggleStudent(st._id)} />
                    <span className="form-check-label">{st.name}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-3 d-flex gap-2">
            <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Publish'}</button>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="skeleton" />
      ) : items.length === 0 ? (
        <div className="empty">
          <div className="empty-ic">+</div>
          <h2 className="h6 mb-1">No announcements yet</h2>
          <p className="small text-secondary mb-3">Create an announcement to notify students on their dashboard.</p>
          <button className="btn btn-primary btn-sm" onClick={() => setForm({ ...emptyAnnouncement })}>New Announcement</button>
        </div>
      ) : (
        <div className="row g-3">
          {items.map((a) => (
            <div key={a._id} className="col-12 col-lg-6">
              <div className="card card-body h-100">
                <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                  <h2 className="h6 mb-0">{a.title}</h2>
                  <span className={`badge bg-${P_TONE[a.priority] || 'secondary'}-subtle text-${P_TONE[a.priority] || 'secondary'}-emphasis`}>
                    {a.priority}
                  </span>
                </div>
                <p className="small mb-2">{a.message}</p>
                <div className="small text-secondary mb-2">
                  Audience: {a.targetStudents?.length ? `${a.targetStudents.length} selected student(s)` : 'All Students'}
                </div>
                <div className="d-flex justify-content-between align-items-center mt-auto pt-2 border-top">
                  <span className="small text-secondary">
                    {new Date(a.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    {a.createdBy?.name ? ` · ${a.createdBy.name}` : ''}
                  </span>
                  <div className="d-flex gap-2">
                    <button
                      className="btn btn-outline-secondary btn-sm"
                      onClick={() => setForm({
                        _id: a._id,
                        title: a.title,
                        priority: a.priority,
                        message: a.message,
                        targetStudents: (a.targetStudents || []).map((x) => x._id || x),
                      })}
                    >
                      Edit
                    </button>
                    <button className="btn btn-outline-danger btn-sm" onClick={() => handleDelete(a)}>Delete</button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
