import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Badge } from '../components/ResourcePage.jsx';
import { useFeedback } from '../components/Feedback.jsx';
import { useApp } from '../context/AppContext';

export default function SubjectDetail() {
  const { id } = useParams();
  const { state, save, remove } = useApp();
  const { toast, confirm } = useFeedback();
  const [noteForm, setNoteForm] = useState({ title: '', content: '' });
  const [asgForm, setAsgForm] = useState({ title: '', dueDate: new Date().toISOString().slice(0, 10), priority: 'Medium' });
  const [showAsgForm, setShowAsgForm] = useState(false);
  const [busy, setBusy] = useState(false);

  const s = state.subjects.find((x) => x._id === id);
  if (state.loading) return <div className="skeleton" />;
  if (!s) return <p>Subject not found. <Link to="/subjects">Back to subjects</Link></p>;

  const list = state.assignments.filter((a) => (a.subject?._id || a.subject) === id);
  const subjectNotes = state.notes.filter((n) => (n.subject?._id || n.subject) === id);
  const doneCount = list.filter((a) => a.status === 'Completed').length;
  const pct = list.length ? Math.round((doneCount / list.length) * 100) : 0;

  async function setAssignmentStatus(a, status) {
    try {
      await save('assignments', {
        ...a,
        subject: a.subject?._id || a.subject,
        status,
      });
      toast(`Assignment marked ${status}.`);
    } catch (err) {
      toast(err.response?.data?.message || 'Could not update assignment.', 'danger');
    }
  }

  async function addSubjectAssignment(e) {
    e.preventDefault();
    if (!asgForm.title.trim() || !asgForm.dueDate) {
      return toast('Assignment title and due date are required.', 'danger');
    }
    setBusy(true);
    try {
      await save('assignments', {
        title: asgForm.title.trim(),
        subject: id,
        dueDate: asgForm.dueDate,
        priority: asgForm.priority,
        status: 'Pending',
      });
      setAsgForm({ title: '', dueDate: new Date().toISOString().slice(0, 10), priority: 'Medium' });
      setShowAsgForm(false);
      toast('Assignment added to subject.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not save assignment.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function addSubjectNote(e) {
    e.preventDefault();
    if (!noteForm.title.trim() || !noteForm.content.trim()) {
      return toast('Note title and content are required.', 'danger');
    }
    setBusy(true);
    try {
      await save('notes', {
        title: noteForm.title.trim(),
        content: noteForm.content.trim(),
        subject: id,
      });
      setNoteForm({ title: '', content: '' });
      toast('Note added to subject.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not save note.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function deleteNote(note) {
    if (!(await confirm(`Delete note "${note.title}"?`))) return;
    try {
      await remove('notes', note._id);
      toast('Note deleted.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not delete note.', 'danger');
    }
  }

  return (
    <div>
      <Link to="/subjects" className="small">← All subjects</Link>
      <div className="card card-body mt-2 mb-3">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2">
          <div>
            <h2 className="h4 mb-1">{s.name} <span className="pill ms-1">{s.code}</span></h2>
            <p className="text-secondary small mb-0">
              {s.faculty ? `Faculty: ${s.faculty}` : 'Faculty not assigned'}
              {s.description ? ` — ${s.description}` : ''}
            </p>
          </div>
          <div className="text-end" style={{ minWidth: 180 }}>
            <div className="small text-secondary mb-1">{doneCount} of {list.length} assignments done ({pct}%)</div>
            <div className="progress" style={{ height: 7 }}>
              <div className="progress-bar" style={{ width: `${pct}%`, background: '#0F766E' }} />
            </div>
          </div>
        </div>
      </div>

      <div className="row g-3">
        <div className="col-lg-6">
          <div className="card h-100">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h3 className="h6 mb-0">Subject Assignments ({list.length})</h3>
                <button className="btn btn-outline-primary btn-sm" onClick={() => setShowAsgForm((v) => !v)}>
                  {showAsgForm ? 'Close' : '+ Add Assignment'}
                </button>
              </div>

              {showAsgForm && (
                <form className="border rounded p-2 mb-3" onSubmit={addSubjectAssignment} noValidate>
                  <div className="mb-2">
                    <input
                      className="form-control form-control-sm"
                      placeholder="Assignment title *"
                      value={asgForm.title}
                      onChange={(e) => setAsgForm({ ...asgForm, title: e.target.value })}
                    />
                  </div>
                  <div className="row g-2 mb-2">
                    <div className="col-6">
                      <input
                        type="date"
                        className="form-control form-control-sm"
                        value={asgForm.dueDate}
                        onChange={(e) => setAsgForm({ ...asgForm, dueDate: e.target.value })}
                      />
                    </div>
                    <div className="col-6">
                      <select
                        className="form-select form-select-sm"
                        value={asgForm.priority}
                        onChange={(e) => setAsgForm({ ...asgForm, priority: e.target.value })}
                      >
                        <option>Low</option>
                        <option>Medium</option>
                        <option>High</option>
                      </select>
                    </div>
                  </div>
                  <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Save Assignment'}</button>
                </form>
              )}

              {list.length === 0 ? (
                <p className="text-secondary small mb-0">No assignments for this subject yet.</p>
              ) : (
                <ul className="list-group list-group-flush">
                  {list.map((a) => (
                    <li key={a._id} className="list-group-item px-0 d-flex justify-content-between align-items-center gap-2">
                      <div>
                        <div className={a.status === 'Completed' ? 'text-decoration-line-through text-secondary small fw-medium' : 'small fw-medium'}>
                          {a.title}
                        </div>
                        <small className="text-secondary">Due {a.dueDate?.slice(0, 10)} · <Badge v={a.priority} /></small>
                      </div>
                      <select
                        className="form-select form-select-sm w-auto"
                        value={a.status}
                        onChange={(e) => setAssignmentStatus(a, e.target.value)}
                      >
                        <option>Pending</option>
                        <option>In Progress</option>
                        <option>Completed</option>
                      </select>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-6">
          <div className="card h-100">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h3 className="h6 mb-0">Subject Notes ({subjectNotes.length})</h3>
                <Link to={`/notes?subject=${id}`} className="small text-decoration-none">All notes →</Link>
              </div>

              <form className="border rounded p-2 mb-3" onSubmit={addSubjectNote} noValidate>
                <div className="mb-2">
                  <input
                    className="form-control form-control-sm"
                    placeholder="Add a note title for this subject"
                    value={noteForm.title}
                    onChange={(e) => setNoteForm({ ...noteForm, title: e.target.value })}
                  />
                </div>
                <div className="mb-2">
                  <textarea
                    rows={2}
                    className="form-control form-control-sm"
                    placeholder="Write study notes…"
                    value={noteForm.content}
                    onChange={(e) => setNoteForm({ ...noteForm, content: e.target.value })}
                  />
                </div>
                <button className="btn btn-primary btn-sm" disabled={busy}>
                  {busy ? 'Saving…' : '+ Add Note'}
                </button>
              </form>

              {subjectNotes.length === 0 ? (
                <p className="text-secondary small mb-0">No notes for this subject yet.</p>
              ) : (
                <div className="d-grid gap-2">
                  {subjectNotes.map((n) => (
                    <div key={n._id} className="border rounded p-2 d-flex justify-content-between align-items-start gap-2">
                      <div>
                        <div className="fw-medium small">{n.pinned ? '📌 ' : ''}{n.title}</div>
                        <div className="small text-secondary">{n.content}</div>
                      </div>
                      <button className="btn btn-outline-danger btn-sm" onClick={() => deleteNote(n)}>Delete</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
