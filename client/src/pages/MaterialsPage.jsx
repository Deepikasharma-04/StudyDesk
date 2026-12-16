import { useCallback, useEffect, useState } from 'react';
import api from '../services/api';
import { useApp } from '../context/AppContext';
import { useFeedback } from '../components/Feedback.jsx';

export default function MaterialsPage() {
  const { state } = useApp();
  const { toast, confirm } = useFeedback();
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [kindFilter, setKindFilter] = useState('');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadMaterials = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/materials', {
        params: {
          search,
          subject: subjectFilter,
          kind: kindFilter,
          bookmarked: bookmarkedOnly ? 'true' : '',
        },
      });
      setMaterials(res.data);
    } catch {
      toast('Could not load study materials.', 'danger');
    } finally {
      setLoading(false);
    }
  }, [search, subjectFilter, kindFilter, bookmarkedOnly, toast]);

  useEffect(() => {
    const id = setTimeout(loadMaterials, 200);
    return () => clearTimeout(id);
  }, [loadMaterials]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.title.trim()) return toast('Title is required.', 'danger');
    if (form.kind === 'file' && !form.file) return toast('Please choose a file to upload.', 'danger');
    if (form.kind === 'link' && !/^https?:\/\/\S+/i.test(form.url.trim())) {
      return toast('Enter a valid http:// or https:// URL.', 'danger');
    }

    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title.trim());
      fd.append('description', form.description.trim());
      fd.append('kind', form.kind);
      if (form.subject) fd.append('subject', form.subject);
      if (form.kind === 'file') fd.append('file', form.file);
      else fd.append('url', form.url.trim());

      const res = await api.post('/materials', fd);
      setMaterials((prev) => [res.data, ...prev]);
      setForm(null);
      toast('Material saved to library.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not save material.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function downloadFile(m) {
    try {
      const res = await api.get(`/materials/${m._id}/download`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = m.fileOriginalName || m.fileName || 'material';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast('Could not download file.', 'danger');
    }
  }

  async function toggleBookmark(m) {
    try {
      const res = await api.patch(`/materials/${m._id}/bookmark`);
      setMaterials((prev) => prev.map((x) => (x._id === m._id ? { ...x, isBookmarked: res.data.isBookmarked } : x)));
      toast(res.data.isBookmarked ? 'Material bookmarked.' : 'Bookmark removed.');
    } catch {
      toast('Could not update bookmark.', 'danger');
    }
  }

  async function handleDelete(m) {
    if (!(await confirm(`Delete "${m.title}"?`))) return;
    try {
      await api.delete(`/materials/${m._id}`);
      setMaterials((prev) => prev.filter((x) => x._id !== m._id));
      toast('Material deleted.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not delete material.', 'danger');
    }
  }

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 mb-3 align-items-center">
        <input
          type="search"
          className="form-control form-control-sm"
          style={{ maxWidth: 220 }}
          placeholder="Search materials..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="form-select form-select-sm w-auto" value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
          <option value="">All subjects</option>
          {(state.subjects || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
        </select>
        <select className="form-select form-select-sm w-auto" value={kindFilter} onChange={(e) => setKindFilter(e.target.value)}>
          <option value="">All types</option>
          <option value="file">Uploaded Files</option>
          <option value="link">External Links</option>
        </select>
        <button
          type="button"
          className={`btn btn-sm ${bookmarkedOnly ? 'btn-warning' : 'btn-outline-secondary'}`}
          onClick={() => setBookmarkedOnly((v) => !v)}
        >
          ★ Bookmarked
        </button>
        <div className="ms-auto d-flex gap-2">
          <button className="btn btn-outline-primary btn-sm" onClick={() => setForm({ title: '', description: '', kind: 'link', url: '', subject: '', file: null })}>
            + Add Link
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => setForm({ title: '', description: '', kind: 'file', url: '', subject: '', file: null })}>
            + Upload File
          </button>
        </div>
      </div>

      {form && (
        <form className="card card-body mb-3" onSubmit={handleSubmit} noValidate>
          <h2 className="h6 mb-3">{form.kind === 'file' ? 'Upload PDF / Document' : 'Save Learning Link'}</h2>
          <div className="row g-3">
            <div className="col-md-5">
              <label className="form-label small mb-1">Title *</label>
              <input className="form-control" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} autoFocus />
            </div>
            <div className="col-md-3">
              <label className="form-label small mb-1">Subject</label>
              <select className="form-select" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
                <option value="">General</option>
                {(state.subjects || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </div>
            <div className="col-md-4">
              {form.kind === 'file' ? (
                <>
                  <label className="form-label small mb-1">File * (PDF, DOC, PPT, TXT, Image · max 10MB)</label>
                  <input
                    type="file"
                    className="form-control"
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md,.csv,.png,.jpg,.jpeg"
                    onChange={(e) => setForm({ ...form, file: e.target.files?.[0] || null })}
                  />
                </>
              ) : (
                <>
                  <label className="form-label small mb-1">URL *</label>
                  <input className="form-control" placeholder="https://..." value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
                </>
              )}
            </div>
            <div className="col-12">
              <label className="form-label small mb-1">Description</label>
              <input className="form-control" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
          </div>
          <div className="mt-3 d-flex gap-2">
            <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Save Material'}</button>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="skeleton" />
      ) : materials.length === 0 ? (
        <div className="empty">
          <div className="empty-ic">📚</div>
          <h2 className="h6 mb-1">No study materials found</h2>
          <p className="small text-secondary mb-3">Upload PDFs, documents, or save useful reference links here.</p>
          <button className="btn btn-primary btn-sm" onClick={() => setForm({ title: '', description: '', kind: 'file', url: '', subject: '', file: null })}>
            Upload Material
          </button>
        </div>
      ) : (
        <div className="row g-3">
          {materials.map((m) => (
            <div key={m._id} className="col-12 col-lg-6">
              <div className="card card-body h-100">
                <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                  <div>
                    <h2 className="h6 mb-0">{m.title}</h2>
                    <div className="small text-secondary">
                      {m.subject?.name || 'General'} · {m.kind === 'file' ? `${m.fileOriginalName} (${Math.max(1, Math.round((m.fileSize || 0) / 1024))} KB)` : 'External Link'}
                    </div>
                  </div>
                  <span className="pill">{m.isShared ? 'Course Resource' : 'Personal'}</span>
                </div>
                {m.description && <p className="small text-secondary mb-2">{m.description}</p>}
                <div className="d-flex flex-wrap gap-2 mt-auto pt-2">
                  {m.kind === 'file' ? (
                    <button className="btn btn-primary btn-sm" onClick={() => downloadFile(m)}>Download</button>
                  ) : (
                    <a href={m.url} target="_blank" rel="noreferrer" className="btn btn-primary btn-sm">Open Link</a>
                  )}
                  <button
                    className={`btn btn-sm ${m.isBookmarked ? 'btn-warning' : 'btn-outline-secondary'}`}
                    onClick={() => toggleBookmark(m)}
                  >
                    {m.isBookmarked ? '★ Bookmarked' : '☆ Bookmark'}
                  </button>
                  {m.canDelete && (
                    <button className="btn btn-outline-danger btn-sm" onClick={() => handleDelete(m)}>Delete</button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
