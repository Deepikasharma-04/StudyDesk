import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { useApp } from '../context/AppContext';
import { useFeedback } from '../components/Feedback.jsx';
import { Badge } from '../components/ResourcePage.jsx';

const SUB_BADGE = {
  Pending: 'warning',
  Submitted: 'primary',
  Reviewed: 'success',
  Late: 'danger',
};

export default function Assignments() {
  const { state, save, remove } = useApp();
  const { toast, confirm } = useFeedback();
  const [sp, setSp] = useSearchParams();
  const [submissions, setSubmissions] = useState([]);
  const [subModal, setSubModal] = useState(null); // { assignment, notes, file }
  const [subBusy, setSubBusy] = useState(false);
  const [createForm, setCreateForm] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');

  const q = sp.get('q') || '';
  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    api.get('/assignments/submissions/my')
      .then((res) => setSubmissions(res.data))
      .catch(() => {});
  }, []);

  const subByAssignment = useMemo(() => {
    const map = {};
    submissions.forEach((s) => {
      const id = s.assignment?._id || s.assignment;
      map[id] = s;
    });
    return map;
  }, [submissions]);

  const enriched = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (state.assignments || [])
      .map((a) => {
        const sub = subByAssignment[a._id] || null;
        const isLate = !sub && a.dueDate && a.dueDate.slice(0, 10) < today && a.status !== 'Completed';
        const effectiveStatus = sub ? sub.status : (isLate ? 'Late' : 'Pending');
        return { ...a, submission: sub, effectiveStatus };
      })
      .filter((a) => {
        if (!needle) return true;
        return `${a.title} ${a.description || ''} ${a.subject?.name || ''}`.toLowerCase().includes(needle);
      })
      .filter((a) => (!statusFilter || a.effectiveStatus === statusFilter))
      .filter((a) => (!subjectFilter || (a.subject?._id || a.subject) === subjectFilter));
  }, [state.assignments, subByAssignment, q, statusFilter, subjectFilter, today]);

  async function submitAssignment(e) {
    e.preventDefault();
    if (!subModal.file && !subModal.notes.trim() && !subModal.assignment.submission?.fileName) {
      return toast('Please attach a file or enter submission notes.', 'danger');
    }
    setSubBusy(true);
    try {
      const fd = new FormData();
      fd.append('notes', subModal.notes.trim());
      if (subModal.file) fd.append('file', subModal.file);
      const res = await api.post(`/assignments/${subModal.assignment._id}/submit`, fd);
      setSubmissions((prev) => {
        const rest = prev.filter((s) => (s.assignment?._id || s.assignment) !== subModal.assignment._id);
        return [res.data, ...rest];
      });
      setSubModal(null);
      toast('Assignment submitted successfully!');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not submit assignment.', 'danger');
    } finally {
      setSubBusy(false);
    }
  }

  async function downloadSubmission(sub) {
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

  async function savePersonalAssignment(e) {
    e.preventDefault();
    if (!createForm.title.trim() || !createForm.subject || !createForm.dueDate) {
      return toast('Title, subject, and due date are required.', 'danger');
    }
    try {
      await save('assignments', createForm);
      setCreateForm(null);
      toast('Assignment saved.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not save assignment.', 'danger');
    }
  }

  async function deletePersonal(a) {
    if (!(await confirm(`Delete assignment "${a.title}"?`))) return;
    try {
      await remove('assignments', a._id);
      toast('Deleted.');
    } catch (err) {
      toast(err.response?.data?.message || 'Only personal assignments can be deleted.', 'danger');
    }
  }

  if (state.loading) return <div className="skeleton" />;

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 mb-3 align-items-center">
        <input
          type="search"
          className="form-control form-control-sm"
          style={{ maxWidth: 210 }}
          placeholder="Search assignments..."
          value={q}
          onChange={(e) => setSp((p) => { e.target.value ? p.set('q', e.target.value) : p.delete('q'); return p; })}
        />
        <select className="form-select form-select-sm w-auto" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All statuses</option>
          <option value="Pending">Pending</option>
          <option value="Submitted">Submitted</option>
          <option value="Reviewed">Reviewed</option>
          <option value="Late">Late</option>
        </select>
        <select className="form-select form-select-sm w-auto" value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
          <option value="">All subjects</option>
          {(state.subjects || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
        </select>
        <button
          className="btn btn-outline-primary btn-sm ms-auto"
          onClick={() => setCreateForm({ title: '', subject: '', dueDate: today, priority: 'Medium', status: 'Pending', description: '' })}
        >
          + Personal Assignment
        </button>
      </div>

      {createForm && (
        <form className="card card-body mb-3" onSubmit={savePersonalAssignment} noValidate>
          <h2 className="h6 mb-3">Add Personal Study Assignment</h2>
          <div className="row g-3">
            <div className="col-md-5">
              <label className="form-label small mb-1">Title *</label>
              <input className="form-control" value={createForm.title} onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })} />
            </div>
            <div className="col-md-3">
              <label className="form-label small mb-1">Subject *</label>
              <select className="form-select" value={createForm.subject} onChange={(e) => setCreateForm({ ...createForm, subject: e.target.value })}>
                <option value="">Select subject</option>
                {(state.subjects || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </div>
            <div className="col-md-2">
              <label className="form-label small mb-1">Due date *</label>
              <input type="date" className="form-control" value={createForm.dueDate} onChange={(e) => setCreateForm({ ...createForm, dueDate: e.target.value })} />
            </div>
            <div className="col-md-2">
              <label className="form-label small mb-1">Priority</label>
              <select className="form-select" value={createForm.priority} onChange={(e) => setCreateForm({ ...createForm, priority: e.target.value })}>
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
              </select>
            </div>
            <div className="col-12">
              <label className="form-label small mb-1">Description</label>
              <textarea rows={2} className="form-control" value={createForm.description} onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })} />
            </div>
          </div>
          <div className="mt-3 d-flex gap-2">
            <button className="btn btn-primary btn-sm">Save</button>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setCreateForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      {enriched.length === 0 ? (
        <div className="empty">
          <div className="empty-ic">📄</div>
          <h2 className="h6 mb-1">No assignments found</h2>
          <p className="small text-secondary mb-0">Try changing your filters or check back when an instructor assigns coursework.</p>
        </div>
      ) : (
        <div className="row g-3">
          {enriched.map((a) => {
            const sub = a.submission;
            return (
              <div key={a._id} className="col-12 col-lg-6">
                <div className="card card-body h-100">
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                    <div>
                      <h2 className="h6 mb-0">{a.title}</h2>
                      <div className="small text-secondary">
                        {a.subject?.name || 'General'} · Due {a.dueDate?.slice(0, 10)} · Max {a.maxMarks || 100} marks
                      </div>
                    </div>
                    <div className="text-nowrap">
                      <Badge v={a.priority} />
                      <span className={`badge bg-${SUB_BADGE[a.effectiveStatus]}-subtle text-${SUB_BADGE[a.effectiveStatus]}-emphasis`}>
                        {a.effectiveStatus}
                      </span>
                    </div>
                  </div>

                  {a.description && <p className="small mb-2">{a.description}</p>}

                  {sub && (
                    <div className="border rounded p-2 mb-2 small bg-body-tertiary">
                      <div className="d-flex justify-content-between">
                        <span>Submitted: {new Date(sub.submittedAt).toLocaleDateString('en-IN')}</span>
                        {sub.marks !== null && sub.marks !== undefined && (
                          <strong className="text-success">Marks: {sub.marks}/{a.maxMarks || 100}</strong>
                        )}
                      </div>
                      {sub.notes && <div className="text-secondary mt-1">Notes: {sub.notes}</div>}
                      {sub.feedback && (
                        <div className="mt-1 p-2 rounded" style={{ background: 'var(--bs-primary-bg-subtle)', color: 'var(--bs-primary-text-emphasis)' }}>
                          <strong>Teacher feedback:</strong> {sub.feedback}
                        </div>
                      )}
                      {sub.fileName && (
                        <button type="button" className="btn btn-link btn-sm p-0 mt-1" onClick={() => downloadSubmission(sub)}>
                          Download my file ({sub.fileOriginalName || 'attachment'})
                        </button>
                      )}
                    </div>
                  )}

                  <div className="d-flex flex-wrap gap-2 mt-auto pt-2">
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => setSubModal({ assignment: a, notes: sub?.notes || '', file: null })}
                    >
                      {sub ? 'Resubmit Work' : 'Submit Assignment'}
                    </button>
                    {!a.isShared && (
                      <button className="btn btn-outline-danger btn-sm" onClick={() => deletePersonal(a)}>Delete</button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {subModal && (
        <div className="modal-back" onClick={() => setSubModal(null)}>
          <form className="card card-body" style={{ maxWidth: 480, width: '100%' }} onSubmit={submitAssignment} onClick={(e) => e.stopPropagation()}>
            <h2 className="h6 mb-1">Submit: {subModal.assignment.title}</h2>
            <p className="small text-secondary mb-3">Attach your PDF/document/image (max 10 MB) and optional notes.</p>
            <div className="mb-3">
              <label className="form-label small mb-1">Attachment</label>
              <input
                type="file"
                className="form-control form-control-sm"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md,.png,.jpg,.jpeg"
                onChange={(e) => setSubModal({ ...subModal, file: e.target.files?.[0] || null })}
              />
            </div>
            <div className="mb-3">
              <label className="form-label small mb-1">Submission notes</label>
              <textarea
                rows={3}
                className="form-control"
                placeholder="Summary, GitHub link, or comments for your instructor..."
                value={subModal.notes}
                onChange={(e) => setSubModal({ ...subModal, notes: e.target.value })}
              />
            </div>
            <div className="d-flex justify-content-end gap-2">
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setSubModal(null)}>Cancel</button>
              <button className="btn btn-primary btn-sm" disabled={subBusy}>{subBusy ? 'Uploading…' : 'Submit Work'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
