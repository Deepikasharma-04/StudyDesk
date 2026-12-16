import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useApp } from '../context/AppContext';
import { useFeedback } from '../components/Feedback.jsx';

export default function BookmarksPage() {
  const { state, save } = useApp();
  const { toast, confirm } = useFeedback();
  const [data, setData] = useState({ resources: [], notes: [], materials: [] });
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('all'); // all | notes | materials | links
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadBookmarks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/bookmarks');
      setData(res.data);
    } catch {
      toast('Could not load bookmarks.', 'danger');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadBookmarks();
  }, [loadBookmarks]);

  async function addResourceBookmark(e) {
    e.preventDefault();
    if (!form.title.trim() || !/^https?:\/\/\S+/i.test(form.url.trim())) {
      return toast('Valid title and http(s) URL are required.', 'danger');
    }
    setBusy(true);
    try {
      const res = await api.post('/bookmarks', {
        title: form.title.trim(),
        url: form.url.trim(),
        category: form.category || 'Resource',
        subject: form.subject || null,
        notes: form.notes.trim(),
      });
      setData((prev) => ({ ...prev, resources: [res.data, ...prev.resources] }));
      setForm(null);
      toast('Resource bookmarked.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not save bookmark.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function unbookmarkNote(n) {
    try {
      await save('notes', { ...n, subject: n.subject?._id || n.subject || null, bookmarked: false });
      setData((prev) => ({ ...prev, notes: prev.notes.filter((x) => x._id !== n._id) }));
      toast('Note removed from bookmarks.');
    } catch {
      toast('Could not update note.', 'danger');
    }
  }

  async function unbookmarkMaterial(m) {
    try {
      await api.patch(`/materials/${m._id}/bookmark`);
      setData((prev) => ({ ...prev, materials: prev.materials.filter((x) => x._id !== m._id) }));
      toast('Material removed from bookmarks.');
    } catch {
      toast('Could not update material.', 'danger');
    }
  }

  async function deleteResource(r) {
    if (!(await confirm(`Remove bookmark "${r.title}"?`))) return;
    try {
      await api.delete(`/bookmarks/${r._id}`);
      setData((prev) => ({ ...prev, resources: prev.resources.filter((x) => x._id !== r._id) }));
      toast('Bookmark removed.');
    } catch {
      toast('Could not remove bookmark.', 'danger');
    }
  }

  if (loading) return <div className="skeleton" />;

  const total = data.notes.length + data.materials.length + data.resources.length;

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 mb-3 align-items-center">
        <div className="btn-group btn-group-sm">
          <button className={`btn ${tab === 'all' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setTab('all')}>All ({total})</button>
          <button className={`btn ${tab === 'notes' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setTab('notes')}>Notes ({data.notes.length})</button>
          <button className={`btn ${tab === 'materials' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setTab('materials')}>Materials ({data.materials.length})</button>
          <button className={`btn ${tab === 'links' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setTab('links')}>Saved Links ({data.resources.length})</button>
        </div>
        <button className="btn btn-primary btn-sm ms-auto" onClick={() => setForm({ title: '', url: '', category: 'Resource', subject: '', notes: '' })}>
          + Bookmark Resource Link
        </button>
      </div>

      {form && (
        <form className="card card-body mb-3" onSubmit={addResourceBookmark} noValidate>
          <h2 className="h6 mb-3">Save Important Resource Bookmark</h2>
          <div className="row g-3">
            <div className="col-md-4">
              <label className="form-label small mb-1">Title *</label>
              <input className="form-control" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} autoFocus />
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">URL *</label>
              <input className="form-control" placeholder="https://..." value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
            </div>
            <div className="col-md-2">
              <label className="form-label small mb-1">Category</label>
              <input className="form-control" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
            </div>
            <div className="col-md-2">
              <label className="form-label small mb-1">Subject</label>
              <select className="form-select" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
                <option value="">General</option>
                {(state.subjects || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </div>
            <div className="col-12">
              <label className="form-label small mb-1">Notes</label>
              <input className="form-control" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </div>
          </div>
          <div className="mt-3 d-flex gap-2">
            <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Save Bookmark'}</button>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      {total === 0 ? (
        <div className="empty">
          <div className="empty-ic">★</div>
          <h2 className="h6 mb-1">No bookmarks yet</h2>
          <p className="small text-secondary mb-3">Star notes in My Notes, bookmark resources in Study Materials, or add important URLs here.</p>
          <div className="d-flex justify-content-center gap-2">
            <Link to="/notes" className="btn btn-outline-secondary btn-sm">Browse Notes</Link>
            <Link to="/materials" className="btn btn-outline-secondary btn-sm">Study Materials</Link>
          </div>
        </div>
      ) : (
        <div className="d-grid gap-3">
          {(tab === 'all' || tab === 'notes') && data.notes.length > 0 && (
            <div className="card card-body">
              <h2 className="h6 mb-2">Bookmarked Notes</h2>
              {data.notes.map((n) => (
                <div key={n._id} className="border-top py-2 d-flex justify-content-between align-items-center gap-2">
                  <div>
                    <div className="fw-medium small">{n.title} {n.subject?.name && <span className="pill ms-1">{n.subject.name}</span>}</div>
                    <div className="small text-secondary text-truncate" style={{ maxWidth: 540 }}>{n.content}</div>
                  </div>
                  <div className="d-flex gap-2">
                    <Link to="/notes" className="btn btn-outline-secondary btn-sm">Open</Link>
                    <button className="btn btn-outline-danger btn-sm" onClick={() => unbookmarkNote(n)}>Remove</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {(tab === 'all' || tab === 'materials') && data.materials.length > 0 && (
            <div className="card card-body">
              <h2 className="h6 mb-2">Bookmarked Study Materials</h2>
              {data.materials.map((m) => (
                <div key={m._id} className="border-top py-2 d-flex justify-content-between align-items-center gap-2">
                  <div>
                    <div className="fw-medium small">{m.title} {m.subject?.name && <span className="pill ms-1">{m.subject.name}</span>}</div>
                    <div className="small text-secondary">{m.kind === 'link' ? m.url : m.fileOriginalName}</div>
                  </div>
                  <div className="d-flex gap-2">
                    <Link to="/materials" className="btn btn-outline-secondary btn-sm">View</Link>
                    <button className="btn btn-outline-danger btn-sm" onClick={() => unbookmarkMaterial(m)}>Remove</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {(tab === 'all' || tab === 'links') && data.resources.length > 0 && (
            <div className="card card-body">
              <h2 className="h6 mb-2">Important Resource Links</h2>
              {data.resources.map((r) => (
                <div key={r._id} className="border-top py-2 d-flex justify-content-between align-items-center gap-2">
                  <div>
                    <div className="fw-medium small">
                      {r.title}
                      <span className="pill ms-2">{r.category}</span>
                      {r.subject?.name && <span className="pill ms-1">{r.subject.name}</span>}
                    </div>
                    <div className="small text-secondary">{r.notes || r.url}</div>
                  </div>
                  <div className="d-flex gap-2">
                    <a href={r.url} target="_blank" rel="noreferrer" className="btn btn-outline-primary btn-sm">Visit</a>
                    <button className="btn btn-outline-danger btn-sm" onClick={() => deleteResource(r)}>Remove</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
