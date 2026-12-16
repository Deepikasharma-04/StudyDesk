import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useFeedback } from '../components/Feedback.jsx';

const EMPTY_NOTE = { title: '', subject: '', content: '', tagsText: '', pinned: false, bookmarked: false };

export default function Notes() {
  const { state, save, remove } = useApp();
  const { toast, confirm } = useFeedback();
  const [sp, setSp] = useSearchParams();
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [subjectFilter, setSubjectFilter] = useState(sp.get('subject') || '');
  const [tagFilter, setTagFilter] = useState('');
  const [sortBy, setSortBy] = useState('pinned');
  const [readingNote, setReadingNote] = useState(null);

  const q = sp.get('q') || '';
  const notes = state.notes || [];

  const allTags = useMemo(() => {
    const set = new Set();
    notes.forEach((n) => (n.tags || []).forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [notes]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (!needle) return true;
        return `${n.title} ${n.content} ${n.subject?.name || ''} ${(n.tags || []).join(' ')}`.toLowerCase().includes(needle);
      })
      .filter((n) => (!subjectFilter || (n.subject?._id || n.subject) === subjectFilter))
      .filter((n) => (!tagFilter || (n.tags || []).includes(tagFilter)))
      .sort((a, b) => {
        if (sortBy === 'pinned') {
          const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
          if (pinDiff !== 0) return pinDiff;
        }
        return (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '');
      });
  }, [notes, q, subjectFilter, tagFilter, sortBy]);

  function openForm(n = null) {
    if (!n) {
      setForm({ ...EMPTY_NOTE });
      return;
    }
    setForm({
      _id: n._id,
      title: n.title || '',
      subject: n.subject?._id || n.subject || '',
      content: n.content || '',
      tagsText: (n.tags || []).join(', '),
      pinned: Boolean(n.pinned),
      bookmarked: Boolean(n.bookmarked),
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) {
      return toast('Note title and content are required.', 'danger');
    }
    setBusy(true);
    try {
      const tags = form.tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      await save('notes', {
        _id: form._id,
        title: form.title.trim(),
        content: form.content.trim(),
        subject: form.subject || null,
        tags,
        pinned: form.pinned,
        bookmarked: form.bookmarked,
      });
      setForm(null);
      toast('Note saved.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not save note.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function toggleFlag(n, key, msgOn, msgOff) {
    try {
      await save('notes', {
        ...n,
        subject: n.subject?._id || n.subject || null,
        [key]: !n[key],
      });
      toast(n[key] ? msgOff : msgOn);
    } catch {
      toast('Could not update note.', 'danger');
    }
  }

  async function handleDelete(n) {
    if (!(await confirm(`Delete note "${n.title}"?`))) return;
    try {
      await remove('notes', n._id);
      toast('Note deleted.');
    } catch {
      toast('Could not delete note.', 'danger');
    }
  }

  function downloadNote(n) {
    const text = `${n.title}\n${n.subject?.name ? `Subject: ${n.subject.name}\n` : ''}${n.tags?.length ? `Tags: ${n.tags.join(', ')}\n` : ''}\n${n.content}\n`;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(n.title || 'note').replace(/[^a-z0-9-_]+/gi, '_').toLowerCase()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (state.loading) return <div className="skeleton" />;

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 mb-3 align-items-center">
        <input
          type="search"
          className="form-control form-control-sm"
          style={{ maxWidth: 220 }}
          placeholder="Search notes or tags..."
          value={q}
          onChange={(e) => setSp((p) => { e.target.value ? p.set('q', e.target.value) : p.delete('q'); return p; })}
        />
        <select className="form-select form-select-sm w-auto" value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
          <option value="">All subjects</option>
          {(state.subjects || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
        </select>
        <select className="form-select form-select-sm w-auto" value={tagFilter} onChange={(e) => setTagFilter(e.target.value)}>
          <option value="">All tags</option>
          {allTags.map((t) => <option key={t} value={t}>#{t}</option>)}
        </select>
        <select className="form-select form-select-sm w-auto" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="pinned">Pinned first</option>
          <option value="recent">Recently updated</option>
        </select>
        <button className="btn btn-primary btn-sm ms-auto" onClick={() => openForm()}>+ New Note</button>
      </div>

      {form && (
        <form className="card card-body mb-3" onSubmit={handleSubmit} noValidate>
          <h2 className="h6 mb-3">{form._id ? 'Edit Note' : 'Create Note'}</h2>
          <div className="row g-3">
            <div className="col-md-5">
              <label className="form-label small mb-1">Note title *</label>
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
              <label className="form-label small mb-1">Tags (comma separated)</label>
              <input className="form-control" placeholder="e.g. exam, formulas, unit-2" value={form.tagsText} onChange={(e) => setForm({ ...form, tagsText: e.target.value })} />
            </div>
            <div className="col-12">
              <label className="form-label small mb-1">Content *</label>
              <textarea rows={5} className="form-control" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
            </div>
            <div className="col-12 d-flex gap-3">
              <label className="form-check small">
                <input type="checkbox" className="form-check-input" checked={form.pinned} onChange={(e) => setForm({ ...form, pinned: e.target.checked })} />
                <span className="form-check-label">Pin to top</span>
              </label>
              <label className="form-check small">
                <input type="checkbox" className="form-check-input" checked={form.bookmarked} onChange={(e) => setForm({ ...form, bookmarked: e.target.checked })} />
                <span className="form-check-label">Bookmark note</span>
              </label>
            </div>
          </div>
          <div className="mt-3 d-flex gap-2">
            <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Save Note'}</button>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      {visible.length === 0 ? (
        <div className="empty">
          <div className="empty-ic">✎</div>
          <h2 className="h6 mb-1">No notes found</h2>
          <p className="small text-secondary mb-3">Create a digital note and organize it by subject and tags.</p>
          <button className="btn btn-primary btn-sm" onClick={() => openForm()}>Add Note</button>
        </div>
      ) : (
        <div className="row g-3">
          {visible.map((n) => (
            <div key={n._id} className="col-12 col-lg-6">
              <div className={`card card-body h-100 ${n.pinned ? 'border-primary-subtle' : ''}`}>
                <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                  <h2 className="h6 mb-0">{n.pinned ? '📌 ' : ''}{n.title}</h2>
                  <span className="small text-secondary text-nowrap">
                    {new Date(n.updatedAt || n.createdAt).toLocaleDateString('en-IN')}
                  </span>
                </div>
                <div className="d-flex flex-wrap gap-1 mb-2">
                  {n.subject?.name && <span className="pill">{n.subject.name}</span>}
                  {(n.tags || []).map((t) => (
                    <span key={t} className="badge bg-secondary-subtle text-secondary-emphasis">#{t}</span>
                  ))}
                </div>
                <p className="small mb-3" style={{ whiteSpace: 'pre-line' }}>
                  {n.content.length > 220 ? `${n.content.slice(0, 220)}…` : n.content}
                </p>
                <div className="d-flex flex-wrap gap-2 mt-auto">
                  <button className="btn btn-outline-secondary btn-sm" onClick={() => toggleFlag(n, 'pinned', 'Note pinned.', 'Note unpinned.')}>
                    {n.pinned ? 'Unpin' : 'Pin'}
                  </button>
                  <button className={`btn btn-sm ${n.bookmarked ? 'btn-warning' : 'btn-outline-secondary'}`} onClick={() => toggleFlag(n, 'bookmarked', 'Bookmarked.', 'Bookmark removed.')}>
                    {n.bookmarked ? '★ Bookmarked' : '☆ Bookmark'}
                  </button>
                  <button className="btn btn-outline-secondary btn-sm" onClick={() => setReadingNote(n)}>Read</button>
                  <button className="btn btn-outline-secondary btn-sm" onClick={() => downloadNote(n)}>Export</button>
                  <button className="btn btn-outline-secondary btn-sm" onClick={() => openForm(n)}>Edit</button>
                  <button className="btn btn-outline-danger btn-sm" onClick={() => handleDelete(n)}>Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {readingNote && (
        <div className="modal-back" onClick={() => setReadingNote(null)}>
          <div className="card card-body" style={{ maxWidth: 600, width: '100%' }} onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-start mb-2">
              <div>
                <h2 className="h5 mb-1">{readingNote.pinned ? '📌 ' : ''}{readingNote.title}</h2>
                <div className="small text-secondary">
                  {readingNote.subject?.name || 'General'} · Updated {new Date(readingNote.updatedAt || readingNote.createdAt).toLocaleString('en-IN')}
                </div>
              </div>
              <button type="button" className="btn-close btn-sm" onClick={() => setReadingNote(null)} />
            </div>
            <div className="border rounded p-3 mb-3 small" style={{ whiteSpace: 'pre-wrap', maxHeight: 360, overflowY: 'auto' }}>
              {readingNote.content}
            </div>
            <div className="d-flex gap-2 justify-content-end">
              <button className="btn btn-outline-secondary btn-sm" onClick={() => downloadNote(readingNote)}>Download .txt</button>
              <button className="btn btn-primary btn-sm" onClick={() => setReadingNote(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
