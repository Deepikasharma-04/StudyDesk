import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import gsap from 'gsap';
import { useApp } from '../context/AppContext';
import { useFeedback } from './Feedback.jsx';
import { useStagger } from '../hooks/useGsap';

const tone = { High: 'danger', Medium: 'warning', Low: 'success', Pending: 'warning', 'In Progress': 'primary', Completed: 'success' };
export const Badge = ({ v }) => <span className={`badge bg-${tone[v]}-subtle text-${tone[v]}-emphasis me-1`}>{v}</span>;
const isDone = (i) => i.status === 'Completed' || i.completed;
const PRI_RANK = { High: 0, Medium: 1, Low: 2 };

/** Generic list + form page used by Subjects, Assignments, Tasks and Notes. */
export default function ResourcePage({ resource, label, fields, statusFilter, canComplete, detailLinks, filterSubject }) {
  const { state, save, remove } = useApp();
  const { toast, confirm } = useFeedback();
  const [sp, setSp] = useSearchParams();
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [sortBy, setSortBy] = useState(() => (resource === 'notes' ? 'pinned' : fields.some((f) => f.name === 'dueDate') ? 'due-asc' : 'newest'));
  const [timeframe, setTimeframe] = useState('');
  const [readingNote, setReadingNote] = useState(null);
  const root = useRef();
  const firstInput = useRef();
  const q = sp.get('q') || '', st = sp.get('status') || '', sub = sp.get('subject') || '', pri = sp.get('priority') || '';
  const today = new Date().toISOString().slice(0, 10);
  const weekEnd = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);

  const hasDueDate = fields.some((f) => f.name === 'dueDate');
  const hasPriority = fields.some((f) => f.name === 'priority');
  const allItems = state[resource] || [];

  const counts = useMemo(() => {
    const completed = allItems.filter(isDone).length;
    const overdue = allItems.filter((i) => i.dueDate && i.dueDate.slice(0, 10) < today && !isDone(i)).length;
    return {
      total: allItems.length,
      completed,
      pending: allItems.length - completed,
      overdue,
    };
  }, [allItems, today]);

  const items = useMemo(() => allItems
    .filter((i) => {
      if (!q.trim()) return true;
      const needle = q.trim().toLowerCase();
      return [i.title, i.name, i.code, i.faculty, i.description, i.content, i.subject?.name]
        .some((v) => String(v || '').toLowerCase().includes(needle));
    })
    .filter((i) => {
      if (!st) return true;
      if (st === 'Overdue') return Boolean(i.dueDate && i.dueDate.slice(0, 10) < today && !isDone(i));
      return resource === 'tasks' ? (i.completed ? 'Completed' : 'Pending') === st : i.status === st;
    })
    .filter((i) => {
      if (!timeframe) return true;
      const d = (i.dueDate || '').slice(0, 10);
      if (timeframe === 'today') return d === today && !isDone(i);
      if (timeframe === 'week') return d >= today && d <= weekEnd && !isDone(i);
      if (timeframe === 'overdue') return Boolean(d && d < today && !isDone(i));
      return true;
    })
    .filter((i) => !sub || (i.subject?._id || i.subject) === sub)
    .filter((i) => !pri || i.priority === pri)
    .sort((a, b) => {
      if (sortBy === 'pinned') {
        const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
        if (pinDiff !== 0) return pinDiff;
      }
      if (sortBy === 'due-asc') return (a.dueDate || '9').localeCompare(b.dueDate || '9');
      if (sortBy === 'due-desc') return (b.dueDate || '').localeCompare(a.dueDate || '');
      if (sortBy === 'priority') return (PRI_RANK[a.priority] ?? 9) - (PRI_RANK[b.priority] ?? 9);
      if (sortBy === 'title') return (a.title || a.name || '').localeCompare(b.title || b.name || '');
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    }), [allItems, resource, q, st, sub, pri, sortBy, timeframe, today, weekEnd]);

  useEffect(() => { if (form) { firstInput.current?.focus(); gsap.from('.res-form', { y: -14, opacity: 0, duration: 0.3 }); } }, [form === null]);
  const setParam = (k, v) => setSp((p) => { v ? p.set(k, v) : p.delete(k); return p; });
  const clearAllFilters = () => {
    setTimeframe('');
    setSp((p) => { ['q', 'status', 'subject', 'priority'].forEach((k) => p.delete(k)); return p; });
  };
  const hasFilters = Boolean(q || st || sub || pri || timeframe);
  const upd = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const open = (i) => setForm(i ? { ...i, subject: i.subject?._id || i.subject || '', dueDate: (i.dueDate || '').slice(0, 10) }
    : Object.fromEntries(fields.map((f) => [f.name, Array.isArray(f.options) ? f.options[0] : ''])));

  async function submit(e) {
    e.preventDefault();
    const missing = fields.find((f) => f.required && !String(form[f.name] || '').trim());
    if (missing) return toast(`${missing.label} is required.`, 'danger');
    setBusy(true);
    try { await save(resource, form); setForm(null); toast('Saved successfully.'); }
    catch (x) { toast(x.response?.data?.message || 'Could not save.', 'danger'); }
    setBusy(false);
  }

  const del = async (i) => {
    if (await confirm('Delete this record? This cannot be undone.')) {
      try { await remove(resource, i._id); toast('Deleted.'); }
      catch (x) { toast(x.response?.data?.message || 'Could not delete.', 'danger'); }
    }
  };

  const toggle = async (i) => {
    try {
      await save(resource, { ...i, subject: i.subject?._id, ...(resource === 'tasks' ? { completed: !i.completed } : { status: isDone(i) ? 'Pending' : 'Completed' }) });
      toast(isDone(i) ? 'Reopened.' : 'Marked as completed.');
    } catch (x) {
      toast(x.response?.data?.message || 'Could not update.', 'danger');
    }
  };

  const setAssignmentStatus = async (i, status) => {
    try {
      await save('assignments', { ...i, subject: i.subject?._id || i.subject, status });
      toast(`Status set to ${status}.`);
    } catch (x) {
      toast(x.response?.data?.message || 'Could not update status.', 'danger');
    }
  };

  const togglePinNote = async (i) => {
    try {
      await save('notes', { ...i, subject: i.subject?._id || i.subject || undefined, pinned: !i.pinned });
      toast(i.pinned ? 'Note unpinned.' : 'Note pinned to top.');
    } catch (x) {
      toast(x.response?.data?.message || 'Could not update note.', 'danger');
    }
  };

  const copyNote = async (i) => {
    try {
      await navigator.clipboard.writeText(`${i.title}\n\n${i.content}`);
      toast('Note copied to clipboard.');
    } catch {
      toast('Could not copy note.', 'danger');
    }
  };

  const downloadNote = (i) => {
    const text = `${i.title}\n${i.subject?.name ? `Subject: ${i.subject.name}\n` : ''}\n${i.content}\n`;
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(i.title || 'note').replace(/[^a-z0-9-_]+/gi, '_').toLowerCase()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast('Note downloaded.');
  };

  const clearCompletedTasks = async () => {
    const doneTasks = allItems.filter((t) => t.completed);
    if (doneTasks.length === 0) return;
    if (!(await confirm(`Delete all ${doneTasks.length} completed task(s)?`))) return;
    try {
      await Promise.all(doneTasks.map((t) => remove('tasks', t._id)));
      toast('Completed tasks cleared.');
    } catch {
      toast('Could not clear some tasks.', 'danger');
    }
  };

  const markAllTasksDone = async () => {
    const openTasks = allItems.filter((t) => !t.completed);
    if (openTasks.length === 0) return;
    try {
      await Promise.all(openTasks.map((t) => save('tasks', { ...t, completed: true })));
      toast('All tasks marked done!');
    } catch {
      toast('Could not update tasks.', 'danger');
    }
  };

  useStagger(root, [items.length, state.loading, q, st, sub, pri, timeframe, sortBy]);
  if (state.loading) return <div className="row g-3">{[1, 2, 3, 4].map((n) => <div key={n} className="col-lg-6"><div className="skeleton" /></div>)}</div>;
  return (
    <div ref={root}>
      <div className="d-flex flex-wrap gap-2 mb-2 align-items-center">
        {statusFilter && <select className="form-select form-select-sm w-auto" value={st} onChange={(e) => setParam('status', e.target.value)}>
          <option value="">All statuses</option>{statusFilter.map((s) => <option key={s}>{s}</option>)}</select>}
        {filterSubject && <select className="form-select form-select-sm w-auto" value={sub} onChange={(e) => setParam('subject', e.target.value)}>
          <option value="">All subjects</option>{state.subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}</select>}
        {hasPriority && <select className="form-select form-select-sm w-auto" value={pri} onChange={(e) => setParam('priority', e.target.value)}>
          <option value="">All priorities</option>{['High', 'Medium', 'Low'].map((p) => <option key={p}>{p}</option>)}</select>}
        {hasDueDate && (
          <select className="form-select form-select-sm w-auto" value={timeframe} onChange={(e) => setTimeframe(e.target.value)}>
            <option value="">All dates</option>
            <option value="today">Due today</option>
            <option value="week">Due this week</option>
            <option value="overdue">Overdue</option>
          </select>
        )}
        <select className="form-select form-select-sm w-auto" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          {resource === 'notes' && <option value="pinned">Pinned first</option>}
          {hasDueDate && <option value="due-asc">Due date ↑</option>}
          {hasDueDate && <option value="due-desc">Due date ↓</option>}
          {hasPriority && <option value="priority">Priority (High → Low)</option>}
          <option value="newest">Newest first</option>
          <option value="title">Name A–Z</option>
        </select>
        {hasFilters && <button className="btn btn-outline-secondary btn-sm" onClick={clearAllFilters}>Clear filters</button>}
        <div className="ms-auto d-flex flex-wrap gap-2">
          {resource === 'tasks' && counts.pending > 0 && (
            <button className="btn btn-outline-success btn-sm" onClick={markAllTasksDone}>Mark all done</button>
          )}
          {resource === 'tasks' && counts.completed > 0 && (
            <button className="btn btn-outline-secondary btn-sm" onClick={clearCompletedTasks}>Clear completed</button>
          )}
          <button className="btn btn-primary btn-sm" onClick={() => open()}>Add {label}</button>
        </div>
      </div>

      <div className="d-flex flex-wrap gap-2 mb-3 align-items-center small">
        <span className="pill">Total: {counts.total}</span>
        {canComplete && <span className="pill">Pending: {counts.pending}</span>}
        {canComplete && <span className="pill">Completed: {counts.completed}</span>}
        {hasDueDate && counts.overdue > 0 && (
          <span className="badge bg-danger-subtle text-danger-emphasis">Overdue: {counts.overdue}</span>
        )}
        {hasFilters && <span className="text-secondary">Showing {items.length} matching {label}(s)</span>}
      </div>

      {state.error && <div className="alert alert-danger py-2">{state.error}</div>}

      {form && (
        <form className="card card-body mb-3 res-form" onSubmit={submit} noValidate>
          <div className="row g-3">
            {fields.map((f, n) => (
              <div key={f.name} className={f.wide ? 'col-12' : 'col-md-6'}>
                <label className="form-label small mb-1">{f.label}</label>
                {f.type === 'textarea' ? <textarea className="form-control" rows={3} value={form[f.name] || ''} onChange={(e) => upd(f.name, e.target.value)} />
                  : f.options ? (
                    <select className="form-select" value={form[f.name] || ''} onChange={(e) => upd(f.name, e.target.value)}>
                      {f.options === 'subjects' ? <><option value="">Select subject</option>{state.subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}</> : f.options.map((o) => <option key={o}>{o}</option>)}
                    </select>
                  ) : <input ref={n === 0 ? firstInput : null} type={f.type || 'text'} className="form-control" value={form[f.name] || ''} onChange={(e) => upd(f.name, e.target.value)} />}
                {f.options === 'subjects' && state.subjects.length === 0 && <div className="form-text text-danger">No subjects yet. <Link to="/subjects">Add a subject first</Link>.</div>}
              </div>
            ))}
          </div>
          <div className="mt-3 d-flex gap-2">
            <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      {items.length === 0 ? <div className="empty" data-anim><div className="empty-ic">+</div><h2 className="h6 mb-1">No {label}s {hasFilters ? 'match your filter' : 'yet'}</h2><p className="small text-secondary mb-3">{hasFilters ? 'Try clearing your filters or create a new record.' : `Create your first ${label} and it will show up here.`}</p><button className="btn btn-primary btn-sm" onClick={() => open()}>Add {label}</button></div> : (
        <div className="row g-3">
          {items.map((i) => {
            const overdue = i.dueDate && i.dueDate.slice(0, 10) < today && !isDone(i);
            const subAssignments = resource === 'subjects' ? state.assignments.filter((a) => (a.subject?._id || a.subject) === i._id) : [];
            const subDone = subAssignments.filter((a) => a.status === 'Completed').length;
            const subNotes = resource === 'subjects' ? state.notes.filter((n) => (n.subject?._id || n.subject) === i._id).length : 0;
            const subPct = subAssignments.length ? Math.round((subDone / subAssignments.length) * 100) : 0;

            return (
              <div key={i._id} data-anim className="col-12 col-lg-6">
                <div className={'card h-100 ' + (overdue ? 'border-danger-subtle' : i.pinned ? 'border-primary-subtle' : '')}>
                  <div className="card-body d-flex flex-column">
                    <div className="d-flex justify-content-between gap-2">
                      <h2 className={'h6 mb-1 ' + (isDone(i) ? 'text-decoration-line-through text-secondary' : '')}>
                        {detailLinks ? <Link to={`/subjects/${i._id}`} className="text-decoration-none">{i.name}</Link> : <>{i.pinned ? '📌 ' : ''}{i.title || i.name}</>}
                      </h2>
                      <div className="text-nowrap">{i.priority && <Badge v={i.priority} />}{resource === 'tasks' ? <Badge v={i.completed ? 'Completed' : 'Pending'} /> : i.status && <Badge v={i.status} />}</div>
                    </div>
                    <p className="small text-secondary mb-2">{[i.code, i.faculty, i.subject?.name, i.dueDate && 'Due ' + i.dueDate.slice(0, 10)].filter(Boolean).join(' · ')}{overdue && <span className="text-danger fw-semibold"> Overdue</span>}</p>
                    {(i.description || i.content) && <p className="small mb-2">{i.description || i.content}</p>}

                    {resource === 'subjects' && (
                      <div className="mb-3">
                        <div className="progress mb-1" style={{ height: 6 }}>
                          <div className="progress-bar" style={{ width: `${subPct}%`, background: '#0F766E' }} />
                        </div>
                        <div className="small text-secondary d-flex justify-content-between">
                          <span>{subDone}/{subAssignments.length} assignments done</span>
                          <span>{subNotes} notes</span>
                        </div>
                      </div>
                    )}

                    <div className="d-flex flex-wrap gap-2 mt-auto align-items-center">
                      {canComplete && <button className="btn btn-outline-success btn-sm" onClick={() => toggle(i)}>{isDone(i) ? 'Reopen' : 'Mark done'}</button>}
                      {resource === 'assignments' && (
                        <select
                          className="form-select form-select-sm w-auto"
                          value={i.status}
                          onChange={(e) => setAssignmentStatus(i, e.target.value)}
                          aria-label="Assignment status"
                        >
                          <option>Pending</option>
                          <option>In Progress</option>
                          <option>Completed</option>
                        </select>
                      )}
                      {resource === 'notes' && (
                        <>
                          <button className="btn btn-outline-secondary btn-sm" onClick={() => togglePinNote(i)}>{i.pinned ? 'Unpin' : 'Pin'}</button>
                          <button className="btn btn-outline-secondary btn-sm" onClick={() => setReadingNote(i)}>Read</button>
                          <button className="btn btn-outline-secondary btn-sm" onClick={() => copyNote(i)}>Copy</button>
                          <button className="btn btn-outline-secondary btn-sm" onClick={() => downloadNote(i)}>Export</button>
                        </>
                      )}
                      <button className="btn btn-outline-secondary btn-sm" onClick={() => open(i)}>Edit</button>
                      <button className="btn btn-outline-danger btn-sm" onClick={() => del(i)}>Delete</button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {readingNote && (
        <div className="modal-back" onClick={() => setReadingNote(null)}>
          <div className="card card-body" style={{ maxWidth: 560, width: '100%' }} onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-start mb-2">
              <div>
                <h2 className="h5 mb-1">{readingNote.pinned ? '📌 ' : ''}{readingNote.title}</h2>
                <div className="small text-secondary">
                  {readingNote.subject?.name || 'General'} · {readingNote.content.trim().split(/\s+/).filter(Boolean).length} words · {readingNote.content.length} chars
                </div>
              </div>
              <button type="button" className="btn-close btn-sm" aria-label="Close" onClick={() => setReadingNote(null)} />
            </div>
            <div className="border rounded p-3 mb-3 small" style={{ whiteSpace: 'pre-wrap', maxHeight: 320, overflowY: 'auto' }}>
              {readingNote.content}
            </div>
            <div className="d-flex gap-2 justify-content-end">
              <button className="btn btn-outline-secondary btn-sm" onClick={() => copyNote(readingNote)}>Copy</button>
              <button className="btn btn-outline-secondary btn-sm" onClick={() => downloadNote(readingNote)}>Download .txt</button>
              <button className="btn btn-primary btn-sm" onClick={() => setReadingNote(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
