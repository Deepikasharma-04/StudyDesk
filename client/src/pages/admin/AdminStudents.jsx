import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import PasswordInput from '../../components/PasswordInput.jsx';
import { isValidEmail, validatePasswordStrength } from '../../utils/validation.js';

const STATUS_TONE = { active: 'success', inactive: 'secondary', suspended: 'danger' };

export default function AdminStudents() {
  const { user: currentUser } = useAuth();
  const { toast, confirm } = useFeedback();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('student');
  const [statusFilter, setStatusFilter] = useState('');
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [resetModal, setResetModal] = useState(null);
  const [resetBusy, setResetBusy] = useState(false);

  const loadUsers = useCallback(async (q = search, r = roleFilter, st = statusFilter) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/users', { params: { search: q, role: r, status: st } });
      setUsers(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load students.');
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, statusFilter]);

  useEffect(() => {
    const id = setTimeout(() => { loadUsers(search, roleFilter, statusFilter); }, 200);
    return () => clearTimeout(id);
  }, [search, roleFilter, statusFilter, loadUsers]);

  async function openDetail(id) {
    setDetailLoading(true);
    setDetail({ loading: true });
    try {
      const res = await api.get(`/admin/users/${id}`);
      setDetail(res.data);
    } catch (err) {
      setDetail(null);
      toast(err.response?.data?.message || 'Could not load student details.', 'danger');
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) {
      return toast('Full name and email address are required.', 'danger');
    }
    if (!isValidEmail(form.email)) {
      return toast('Please enter a valid email address.', 'danger');
    }

    setBusy(true);
    try {
      const res = await api.put(`/admin/users/${form._id}`, {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        department: form.department.trim(),
        semester: form.semester.trim(),
        role: form.role,
        status: form.status,
      });
      setUsers((prev) => prev.map((u) => (u._id === form._id ? res.data : u)));
      toast('Account updated successfully.');
      setForm(null);
    } catch (err) {
      toast(err.response?.data?.message || 'Could not update account.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function setAccountStatus(target, nextStatus) {
    try {
      const res = await api.patch(`/admin/users/${target._id}/status`, { status: nextStatus });
      const updated = res.data.user || res.data;
      setUsers((prev) => prev.map((u) => (u._id === target._id ? updated : u)));
      toast(res.data.message || `Account set to ${nextStatus}.`);
    } catch (err) {
      toast(err.response?.data?.message || 'Could not update status.', 'danger');
    }
  }

  async function handleResetPassword(e) {
    e.preventDefault();
    const pwErr = validatePasswordStrength(resetModal.newPassword);
    if (pwErr) return toast(pwErr, 'danger');
    if (resetModal.newPassword !== resetModal.confirmPassword) {
      return toast('Passwords do not match.', 'danger');
    }

    setResetBusy(true);
    try {
      const res = await api.patch(`/admin/users/${resetModal.user._id}/reset-password`, {
        newPassword: resetModal.newPassword,
      });
      if (res.data.user) {
        setUsers((prev) => prev.map((u) => (u._id === resetModal.user._id ? res.data.user : u)));
      }
      setResetModal(null);
      toast(res.data.message || 'Temporary password set.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not reset password.', 'danger');
    } finally {
      setResetBusy(false);
    }
  }

  async function handleDelete(target) {
    const ok = await confirm(`Delete user "${target.name}" (${target.email})? All their tasks, notes, and submissions will be permanently removed.`);
    if (!ok) return;
    try {
      await api.delete(`/admin/users/${target._id}`);
      setUsers((prev) => prev.filter((u) => u._id !== target._id));
      toast('User account deleted.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not delete user.', 'danger');
    }
  }

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 mb-3 align-items-center">
        <input
          type="search"
          className="form-control form-control-sm"
          style={{ maxWidth: 240 }}
          placeholder="Search name, email, department..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="form-select form-select-sm w-auto" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
          <option value="student">Students</option>
          <option value="">All roles</option>
          <option value="admin">Admins</option>
        </select>
        <select className="form-select form-select-sm w-auto" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="suspended">Suspended</option>
        </select>
        <Link to="/admin/create-account" className="btn btn-primary btn-sm ms-auto">+ Create Account</Link>
      </div>

      {error && <div className="alert alert-danger py-2 small">{error}</div>}

      {form && (
        <form className="card card-body mb-3" onSubmit={handleSubmit} noValidate>
          <h2 className="h6 mb-3">Edit User Account</h2>
          <div className="row g-3">
            <div className="col-md-4">
              <label className="form-label small mb-1">Full name *</label>
              <input className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Email address *</label>
              <input type="email" className="form-control" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Phone</label>
              <input className="form-control" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Department</label>
              <input className="form-control" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Semester</label>
              <input className="form-control" value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })} />
            </div>
            <div className="col-md-2">
              <label className="form-label small mb-1">Role</label>
              <select
                className="form-select"
                value={form.role}
                disabled={String(form._id) === String(currentUser?._id)}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                <option value="student">Student</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div className="col-md-2">
              <label className="form-label small mb-1">Status</label>
              <select
                className="form-select"
                value={form.status}
                disabled={String(form._id) === String(currentUser?._id)}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
          </div>
          <div className="mt-3 d-flex gap-2">
            <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Save Changes'}</button>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="skeleton" />
      ) : users.length === 0 ? (
        <div className="empty">
          <div className="empty-ic">+</div>
          <h2 className="h6 mb-1">No accounts found</h2>
          <p className="small text-secondary mb-3">Create a new student account or adjust your filters.</p>
          <Link to="/admin/create-account" className="btn btn-primary btn-sm">Create Account</Link>
        </div>
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr className="small text-secondary">
                  <th>Name</th>
                  <th>Email</th>
                  <th>Department / Sem</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSelf = String(u._id) === String(currentUser?._id);
                  const st = u.status || (u.isActive ? 'active' : 'inactive');
                  return (
                    <tr key={u._id}>
                      <td className="fw-medium">
                        {u.name}
                        {isSelf && <span className="pill ms-2">You</span>}
                        {u.mustChangePassword && <span className="badge bg-info-subtle text-info-emphasis ms-2">Temp PW</span>}
                      </td>
                      <td className="small text-secondary">{u.email}</td>
                      <td className="small text-secondary">{[u.department, u.semester].filter(Boolean).join(' · ') || '—'}</td>
                      <td>
                        <span className={`badge bg-${u.role === 'admin' ? 'primary' : 'secondary'}-subtle text-${u.role === 'admin' ? 'primary' : 'secondary'}-emphasis text-capitalize`}>
                          {u.role}
                        </span>
                      </td>
                      <td>
                        <span className={`badge bg-${STATUS_TONE[st] || 'secondary'}-subtle text-${STATUS_TONE[st] || 'secondary'}-emphasis text-capitalize`}>
                          {st}
                        </span>
                      </td>
                      <td className="text-end text-nowrap">
                        <button className="btn btn-outline-secondary btn-sm me-1" onClick={() => openDetail(u._id)}>Profile</button>
                        <button
                          className="btn btn-outline-secondary btn-sm me-1"
                          onClick={() => setForm({
                            _id: u._id,
                            name: u.name,
                            email: u.email,
                            phone: u.phone || '',
                            department: u.department || '',
                            semester: u.semester || '',
                            role: u.role,
                            status: st,
                          })}
                        >
                          Edit
                        </button>
                        <button
                          className="btn btn-outline-secondary btn-sm me-1"
                          onClick={() => setResetModal({ user: u, newPassword: '', confirmPassword: '' })}
                        >
                          Reset PW
                        </button>
                        {st === 'active' ? (
                          <>
                            <button className="btn btn-outline-warning btn-sm me-1" disabled={isSelf} onClick={() => setAccountStatus(u, 'inactive')}>Deactivate</button>
                            <button className="btn btn-outline-danger btn-sm me-1" disabled={isSelf} onClick={() => setAccountStatus(u, 'suspended')}>Suspend</button>
                          </>
                        ) : (
                          <button className="btn btn-outline-success btn-sm me-1" disabled={isSelf} onClick={() => setAccountStatus(u, 'active')}>Activate</button>
                        )}
                        <button className="btn btn-outline-danger btn-sm" disabled={isSelf} onClick={() => handleDelete(u)}>Delete</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {resetModal && (
        <div className="modal-back" onClick={() => setResetModal(null)}>
          <form className="card card-body" style={{ maxWidth: 420, width: '100%' }} onClick={(e) => e.stopPropagation()} onSubmit={handleResetPassword} noValidate>
            <h2 className="h6 mb-1">Reset Password</h2>
            <p className="small text-secondary mb-3">
              Set a temporary password for <strong>{resetModal.user.name}</strong>.
            </p>
            <div className="mb-3">
              <label className="form-label small mb-1">Temporary password *</label>
              <PasswordInput
                value={resetModal.newPassword}
                onChange={(e) => setResetModal({ ...resetModal, newPassword: e.target.value })}
                autoFocus
                autoComplete="new-password"
                ariaLabel="Temporary password"
              />
            </div>
            <div className="mb-3">
              <label className="form-label small mb-1">Confirm temporary password *</label>
              <PasswordInput
                value={resetModal.confirmPassword}
                onChange={(e) => setResetModal({ ...resetModal, confirmPassword: e.target.value })}
                autoComplete="new-password"
                ariaLabel="Confirm temporary password"
              />
            </div>
            <div className="d-flex gap-2 justify-content-end">
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setResetModal(null)}>Cancel</button>
              <button className="btn btn-primary btn-sm" disabled={resetBusy}>{resetBusy ? 'Resetting…' : 'Set Password'}</button>
            </div>
          </form>
        </div>
      )}

      {detail && (
        <div className="modal-back" onClick={() => setDetail(null)}>
          <div className="card card-body" style={{ maxWidth: 640, width: '100%', maxHeight: '85vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
            {detailLoading || detail.loading ? (
              <div className="py-4 text-center text-secondary small">Loading student profile &amp; performance…</div>
            ) : (
              <>
                <div className="d-flex justify-content-between align-items-start mb-3">
                  <div>
                    <h2 className="h5 mb-0">{detail.user.name}</h2>
                    <div className="small text-secondary">
                      {detail.user.email}
                      {detail.user.phone ? ` · ${detail.user.phone}` : ''}
                      {detail.user.department ? ` · ${detail.user.department}` : ''}
                      {detail.user.semester ? ` (${detail.user.semester})` : ''}
                    </div>
                  </div>
                  <button type="button" className="btn-close btn-sm" onClick={() => setDetail(null)} />
                </div>

                <div className="row g-2 mb-3 text-center">
                  {[
                    ['Tasks Done', `${detail.summary.completedTasks}/${detail.summary.taskCount}`],
                    ['Submissions', detail.summary.submissionCount],
                    ['Quiz Avg', `${detail.summary.avgQuizPct}%`],
                    ['Attendance', `${detail.summary.attendancePct}%`],
                    ['Focus Time', `${detail.summary.focusMinutes}m`],
                    ['Notes', detail.summary.noteCount],
                  ].map(([l, v]) => (
                    <div key={l} className="col-4 col-md-2">
                      <div className="border rounded p-2">
                        <div className="fw-semibold">{v}</div>
                        <div className="small text-secondary" style={{ fontSize: 11 }}>{l}</div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="small text-secondary mb-3">
                  Registered: {new Date(detail.user.createdAt).toLocaleString('en-IN')}
                  {detail.user.lastLogin && ` · Last login: ${new Date(detail.user.lastLogin).toLocaleString('en-IN')}`}
                </div>

                <h3 className="h6">Recent Quiz Attempts</h3>
                {detail.quizAttempts?.length ? (
                  <ul className="list-group list-group-flush mb-3">
                    {detail.quizAttempts.slice(0, 5).map((q) => (
                      <li key={q._id} className="list-group-item px-0 py-1 d-flex justify-content-between small">
                        <span>{q.quiz?.title || 'Quiz'}</span>
                        <span className="pill">{q.score}/{q.totalMarks} ({q.percentage}%)</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="small text-secondary mb-3">No quiz attempts yet.</p>}

                <h3 className="h6">Recent Submissions</h3>
                {detail.submissions?.length ? (
                  <ul className="list-group list-group-flush mb-3">
                    {detail.submissions.slice(0, 5).map((s) => (
                      <li key={s._id} className="list-group-item px-0 py-1 d-flex justify-content-between small">
                        <span>{s.assignment?.title || 'Assignment'}</span>
                        <span>{s.status}{s.marks !== null && s.marks !== undefined ? ` · ${s.marks}/${s.assignment?.maxMarks || 100}` : ''}</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="small text-secondary mb-3">No assignment submissions yet.</p>}

                <div className="text-end">
                  <button className="btn btn-primary btn-sm" onClick={() => setDetail(null)}>Close</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
