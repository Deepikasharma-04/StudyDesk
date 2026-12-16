import { useEffect, useMemo, useState } from 'react';
import api from '../../services/api';
import { useFeedback } from '../../components/Feedback.jsx';

const emptySubject = { name: '', code: '', faculty: '', description: '', assignedStudents: [] };

export default function AdminSubjects() {
  const { toast, confirm } = useFeedback();
  const [subjects, setSubjects] = useState([]);
  const [students, setStudents] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  // Course materials drawer/modal per subject
  const [matSubject, setMatSubject] = useState(null);
  const [matForm, setMatForm] = useState({ title: '', kind: 'link', url: '', description: '', file: null });
  const [matBusy, setMatBusy] = useState(false);

  async function loadSubjects() {
    setLoading(true);
    setError('');
    try {
      const [subRes, stuRes, matRes] = await Promise.all([
        api.get('/admin/subjects'),
        api.get('/admin/users', { params: { role: 'student' } }),
        api.get('/materials'),
      ]);
      setSubjects(subRes.data);
      setStudents(stuRes.data);
      setMaterials(matRes.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load subjects.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSubjects();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return subjects;
    return subjects.filter((s) =>
      [s.name, s.code, s.faculty].some((v) => (v || '').toLowerCase().includes(q))
    );
  }, [subjects, search]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.name.trim() || !form.code.trim()) {
      return toast('Subject name and code are required.', 'danger');
    }
    setBusy(true);
    try {
      const payload = {
        name: form.name.trim(),
        code: form.code.trim(),
        faculty: form.faculty.trim(),
        description: form.description.trim(),
        assignedStudents: form.assignedStudents || [],
      };
      if (form._id) {
        const res = await api.put(`/admin/subjects/${form._id}`, payload);
        setSubjects((prev) => prev.map((s) => (s._id === form._id ? res.data : s)));
        toast('Subject updated.');
      } else {
        const res = await api.post('/admin/subjects', payload);
        setSubjects((prev) => [res.data, ...prev]);
        toast('Subject added.');
      }
      setForm(null);
    } catch (err) {
      toast(err.response?.data?.message || 'Could not save subject.', 'danger');
    } finally {
      setBusy(false);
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

  async function handleDelete(subject) {
    const ok = await confirm(`Delete subject "${subject.name}"?`);
    if (!ok) return;
    try {
      await api.delete(`/admin/subjects/${subject._id}`);
      setSubjects((prev) => prev.filter((s) => s._id !== subject._id));
      toast('Subject deleted.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not delete subject.', 'danger');
    }
  }

  async function addCourseMaterial(e) {
    e.preventDefault();
    if (!matForm.title.trim()) return toast('Material title is required.', 'danger');
    setMatBusy(true);
    try {
      const fd = new FormData();
      fd.append('title', matForm.title.trim());
      fd.append('description', matForm.description.trim());
      fd.append('kind', matForm.kind);
      fd.append('subject', matSubject._id);
      if (matForm.kind === 'file') fd.append('file', matForm.file);
      else fd.append('url', matForm.url.trim());
      const res = await api.post('/materials', fd);
      setMaterials((prev) => [res.data, ...prev]);
      setMatForm({ title: '', kind: 'link', url: '', description: '', file: null });
      toast('Course material added.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not add material.', 'danger');
    } finally {
      setMatBusy(false);
    }
  }

  async function deleteMaterial(id) {
    try {
      await api.delete(`/materials/${id}`);
      setMaterials((prev) => prev.filter((m) => m._id !== id));
      toast('Material deleted.');
    } catch {
      toast('Could not delete material.', 'danger');
    }
  }

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 mb-3 align-items-center">
        <input
          type="search"
          className="form-control form-control-sm"
          style={{ maxWidth: 260 }}
          placeholder="Search subject, code, or faculty"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button className="btn btn-primary btn-sm ms-auto" onClick={() => setForm({ ...emptySubject })}>
          + Add Subject
        </button>
      </div>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      {form && (
        <form className="card card-body mb-3" onSubmit={handleSubmit} noValidate>
          <h2 className="h6 mb-3">{form._id ? 'Edit Subject' : 'Add Subject'}</h2>
          <div className="row g-3">
            <div className="col-md-4">
              <label className="form-label small mb-1">Subject name *</label>
              <input className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Subject code *</label>
              <input className="form-control" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Teacher / Faculty</label>
              <input className="form-control" value={form.faculty} onChange={(e) => setForm({ ...form, faculty: e.target.value })} />
            </div>
            <div className="col-12">
              <label className="form-label small mb-1">Description</label>
              <textarea rows={2} className="form-control" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div className="col-12">
              <label className="form-label small mb-1">Assign to specific students (leave all unchecked for all students)</label>
              <div className="border rounded p-2 d-flex flex-wrap gap-3" style={{ maxHeight: 140, overflowY: 'auto' }}>
                {students.map((st) => (
                  <label key={st._id} className="form-check small mb-0">
                    <input
                      type="checkbox"
                      className="form-check-input"
                      checked={form.assignedStudents.includes(st._id)}
                      onChange={() => toggleStudent(st._id)}
                    />
                    <span className="form-check-label">{st.name}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <div className="mt-3 d-flex gap-2">
            <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Save Subject'}</button>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="skeleton" />
      ) : filtered.length === 0 ? (
        <div className="empty">
          <div className="empty-ic">+</div>
          <h2 className="h6 mb-1">No subjects found</h2>
          <p className="small text-secondary mb-3">Create a subject to organize courses, assignments, and materials.</p>
          <button className="btn btn-primary btn-sm" onClick={() => setForm({ ...emptySubject })}>Add Subject</button>
        </div>
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr className="small text-secondary">
                  <th>Subject</th>
                  <th>Code</th>
                  <th>Teacher</th>
                  <th>Enrollment</th>
                  <th>Materials</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((s) => {
                  const matCount = materials.filter((m) => (m.subject?._id || m.subject) === s._id).length;
                  return (
                    <tr key={s._id}>
                      <td>
                        <div className="fw-medium">{s.name}</div>
                        {s.description && <div className="small text-secondary text-truncate" style={{ maxWidth: 260 }}>{s.description}</div>}
                      </td>
                      <td><span className="pill">{s.code}</span></td>
                      <td className="small text-secondary">{s.faculty || '—'}</td>
                      <td className="small text-secondary">
                        {s.assignedStudents?.length ? `${s.assignedStudents.length} assigned` : 'All students'}
                      </td>
                      <td>
                        <button className="btn btn-outline-primary btn-sm" onClick={() => setMatSubject(s)}>
                          Materials ({matCount})
                        </button>
                      </td>
                      <td className="text-end text-nowrap">
                        <button
                          className="btn btn-outline-secondary btn-sm me-1"
                          onClick={() => setForm({
                            _id: s._id,
                            name: s.name,
                            code: s.code,
                            faculty: s.faculty || '',
                            description: s.description || '',
                            assignedStudents: (s.assignedStudents || []).map((x) => x._id || x),
                          })}
                        >
                          Edit
                        </button>
                        <button className="btn btn-outline-danger btn-sm" onClick={() => handleDelete(s)}>Delete</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {matSubject && (
        <div className="modal-back" onClick={() => setMatSubject(null)}>
          <div className="card card-body" style={{ maxWidth: 620, width: '100%', maxHeight: '85vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 className="h6 mb-0">Course Materials: {matSubject.name}</h2>
              <button type="button" className="btn-close btn-sm" onClick={() => setMatSubject(null)} />
            </div>

            <form className="border rounded p-3 mb-3" onSubmit={addCourseMaterial}>
              <div className="row g-2">
                <div className="col-md-6">
                  <input className="form-control form-control-sm" placeholder="Material title *" value={matForm.title} onChange={(e) => setMatForm({ ...matForm, title: e.target.value })} />
                </div>
                <div className="col-md-6">
                  <select className="form-select form-select-sm" value={matForm.kind} onChange={(e) => setMatForm({ ...matForm, kind: e.target.value })}>
                    <option value="link">External Link</option>
                    <option value="file">Upload File (PDF/DOC)</option>
                  </select>
                </div>
                <div className="col-12">
                  {matForm.kind === 'file' ? (
                    <input type="file" className="form-control form-control-sm" onChange={(e) => setMatForm({ ...matForm, file: e.target.files?.[0] || null })} />
                  ) : (
                    <input className="form-control form-control-sm" placeholder="https://..." value={matForm.url} onChange={(e) => setMatForm({ ...matForm, url: e.target.value })} />
                  )}
                </div>
              </div>
              <button className="btn btn-primary btn-sm mt-2" disabled={matBusy}>{matBusy ? 'Uploading…' : '+ Add Course Material'}</button>
            </form>

            {materials.filter((m) => (m.subject?._id || m.subject) === matSubject._id).length === 0 ? (
              <p className="small text-secondary mb-0">No materials uploaded for this subject yet.</p>
            ) : (
              materials.filter((m) => (m.subject?._id || m.subject) === matSubject._id).map((m) => (
                <div key={m._id} className="border-top py-2 d-flex justify-content-between align-items-center small">
                  <div>
                    <div className="fw-medium">{m.title}</div>
                    <div className="text-secondary">{m.kind === 'file' ? m.fileOriginalName : m.url}</div>
                  </div>
                  <button className="btn btn-outline-danger btn-sm py-0 px-2" onClick={() => deleteMaterial(m._id)}>Delete</button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
