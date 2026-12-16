import { useEffect, useState } from 'react';
import api from '../../services/api';
import { useFeedback } from '../../components/Feedback.jsx';

export default function AdminFeedback() {
  const { toast, confirm } = useFeedback();
  const [items, setItems] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);
  const [adminNote, setAdminNote] = useState('');
  const [busy, setBusy] = useState(false);

  async function loadFeedback(status = statusFilter) {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/feedback', { params: status ? { status } : {} });
      setItems(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load feedback.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadFeedback(statusFilter);
  }, [statusFilter]);

  function openDetail(item) {
    setSelected(item);
    setAdminNote(item.adminNote || '');
  }

  async function updateStatus(item, nextStatus, note = item.adminNote) {
    setBusy(true);
    try {
      const res = await api.put(`/admin/feedback/${item._id}`, {
        status: nextStatus,
        adminNote: note,
      });
      setItems((prev) => prev.map((f) => (f._id === item._id ? res.data : f)));
      if (selected?._id === item._id) {
        setSelected(res.data);
      }
      toast(nextStatus === 'Reviewed' ? 'Marked as reviewed.' : 'Marked as pending.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not update feedback.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(item) {
    const ok = await confirm(`Delete feedback "${item.subject}"?`);
    if (!ok) return;
    try {
      await api.delete(`/admin/feedback/${item._id}`);
      setItems((prev) => prev.filter((f) => f._id !== item._id));
      if (selected?._id === item._id) setSelected(null);
      toast('Feedback deleted.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not delete feedback.', 'danger');
    }
  }

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 mb-3 align-items-center">
        <div className="btn-group btn-group-sm">
          {[['', 'All'], ['Pending', 'Pending'], ['Reviewed', 'Reviewed']].map(([val, label]) => (
            <button
              key={label}
              type="button"
              className={`btn ${statusFilter === val ? 'btn-primary' : 'btn-outline-secondary'}`}
              onClick={() => setStatusFilter(val)}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="small text-secondary ms-auto">{items.length} feedback item(s)</span>
      </div>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      {loading ? (
        <div className="skeleton" />
      ) : items.length === 0 ? (
        <div className="empty">
          <div className="empty-ic">!</div>
          <h2 className="h6 mb-1">No feedback found</h2>
          <p className="small text-secondary mb-0">Student feedback submissions will appear here.</p>
        </div>
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr className="small text-secondary">
                  <th>Student</th>
                  <th>Subject</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((f) => (
                  <tr key={f._id}>
                    <td>
                      <div className="fw-medium small">{f.student?.name || 'Student'}</div>
                      <div className="small text-secondary">{f.student?.email || ''}</div>
                    </td>
                    <td className="fw-medium small">{f.subject}</td>
                    <td><span className="pill">{f.category}</span></td>
                    <td>
                      <span className={`badge bg-${f.status === 'Reviewed' ? 'success' : 'warning'}-subtle text-${f.status === 'Reviewed' ? 'success' : 'warning'}-emphasis`}>
                        {f.status}
                      </span>
                    </td>
                    <td className="small text-secondary">{new Date(f.createdAt).toLocaleDateString('en-IN')}</td>
                    <td className="text-end text-nowrap">
                      <button className="btn btn-outline-secondary btn-sm me-1" onClick={() => openDetail(f)}>View</button>
                      {f.status !== 'Reviewed' ? (
                        <button
                          className="btn btn-outline-success btn-sm me-1"
                          disabled={busy}
                          onClick={() => updateStatus(f, 'Reviewed')}
                        >
                          Mark Reviewed
                        </button>
                      ) : (
                        <button
                          className="btn btn-outline-secondary btn-sm me-1"
                          disabled={busy}
                          onClick={() => updateStatus(f, 'Pending')}
                        >
                          Reopen
                        </button>
                      )}
                      <button className="btn btn-outline-danger btn-sm" onClick={() => handleDelete(f)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selected && (
        <div className="modal-back" onClick={() => setSelected(null)}>
          <div className="card card-body" style={{ maxWidth: 520, width: '100%' }} onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-start mb-2">
              <div>
                <span className="pill me-2">{selected.category}</span>
                <span className={`badge bg-${selected.status === 'Reviewed' ? 'success' : 'warning'}-subtle text-${selected.status === 'Reviewed' ? 'success' : 'warning'}-emphasis`}>
                  {selected.status}
                </span>
                <h2 className="h5 mt-2 mb-0">{selected.subject}</h2>
              </div>
            </div>
            <p className="small text-secondary mb-2">
              From: <strong>{selected.student?.name || 'Student'}</strong> ({selected.student?.email || 'N/A'}) · {new Date(selected.createdAt).toLocaleString('en-IN')}
            </p>
            <div className="border rounded p-3 mb-3 small" style={{ whiteSpace: 'pre-wrap' }}>
              {selected.message}
            </div>
            <div className="mb-3">
              <label className="form-label small mb-1">Admin reply / note (visible to student)</label>
              <textarea
                rows={2}
                className="form-control form-control-sm"
                placeholder="Optional note for this feedback"
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
              />
            </div>
            <div className="d-flex justify-content-between align-items-center">
              <button className="btn btn-outline-danger btn-sm" onClick={() => handleDelete(selected)}>Delete</button>
              <div className="d-flex gap-2">
                <button className="btn btn-outline-secondary btn-sm" onClick={() => setSelected(null)}>Close</button>
                <button
                  className="btn btn-primary btn-sm"
                  disabled={busy}
                  onClick={() => updateStatus(selected, 'Reviewed', adminNote)}
                >
                  {busy ? 'Saving…' : 'Mark as Reviewed'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
