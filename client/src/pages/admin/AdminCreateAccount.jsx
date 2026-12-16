import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { useFeedback } from '../../components/Feedback.jsx';
import PasswordInput from '../../components/PasswordInput.jsx';
import { isValidEmail, validatePasswordStrength } from '../../utils/validation.js';

const INITIAL = {
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
  phone: '',
  department: '',
  semester: '',
  role: 'student',
  status: 'active',
  mustChangePassword: true,
};

function generateStrongPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
  const nums = '23456789';
  let out = 'Sd';
  for (let i = 0; i < 6; i += 1) out += chars[Math.floor(Math.random() * chars.length)];
  for (let i = 0; i < 2; i += 1) out += nums[Math.floor(Math.random() * nums.length)];
  return out;
}

export default function AdminCreateAccount() {
  const { toast } = useFeedback();
  const [form, setForm] = useState(INITIAL);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [createdList, setCreatedList] = useState([]);

  // Admin invitation code management
  const [invites, setInvites] = useState([]);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteHours, setInviteHours] = useState(24);
  const [latestCode, setLatestCode] = useState('');
  const [inviteBusy, setInviteBusy] = useState(false);

  useEffect(() => {
    api.get('/admin/invitations')
      .then((res) => setInvites(res.data))
      .catch(() => {});
  }, []);

  function fillGeneratedPassword() {
    const pw = generateStrongPassword();
    setForm((f) => ({ ...f, password: pw, confirmPassword: pw }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!form.name.trim() || !form.email.trim() || !form.password) {
      return setError('Full name, email address, and password are required.');
    }
    if (!isValidEmail(form.email)) {
      return setError('Please enter a valid email address.');
    }
    const pwErr = validatePasswordStrength(form.password);
    if (pwErr) return setError(pwErr);
    if (form.password !== form.confirmPassword) {
      return setError('Passwords do not match.');
    }

    setBusy(true);
    try {
      const res = await api.post('/admin/users', {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
        phone: form.phone.trim(),
        department: form.department.trim(),
        semester: form.semester.trim(),
        role: form.role,
        status: form.status,
        isActive: form.status === 'active',
        mustChangePassword: form.mustChangePassword,
      });
      setCreatedList((prev) => [{ ...res.data, tempPassword: form.password }, ...prev]);
      setForm(INITIAL);
      toast(`Account created for ${res.data.name}!`);
    } catch (err) {
      const msg = err.response?.data?.message || 'Could not create account.';
      setError(msg);
      toast(msg, 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateInvite(e) {
    e.preventDefault();
    setInviteBusy(true);
    try {
      const res = await api.post('/admin/invitations', {
        email: inviteEmail.trim(),
        expiresInHours: inviteHours,
      });
      setLatestCode(res.data.rawCode);
      setInvites((prev) => [res.data.invitation, ...prev]);
      setInviteEmail('');
      toast('Single-use admin invitation code generated.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not generate invitation.', 'danger');
    } finally {
      setInviteBusy(false);
    }
  }

  async function revokeInvite(id) {
    try {
      const res = await api.delete(`/admin/invitations/${id}`);
      setInvites((prev) => prev.map((x) => (x._id === id ? res.data.invitation : x)));
      toast('Invitation revoked.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not revoke invitation.', 'danger');
    }
  }

  return (
    <div className="row g-3">
      <div className="col-lg-7">
        <form className="card card-body" onSubmit={handleSubmit} noValidate>
          <div className="d-flex justify-content-between align-items-center mb-3">
            <div>
              <h2 className="h5 mb-0">Create New User Account</h2>
              <small className="text-secondary">Directly provision student or authorized administrator accounts without self-registration.</small>
            </div>
            <Link to="/admin/students" className="btn btn-outline-secondary btn-sm">All Accounts</Link>
          </div>

          {error && <div className="alert alert-danger py-2 small">{error}</div>}

          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label small mb-1">Full name *</label>
              <input className="form-control" placeholder="e.g. Priya Nair" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
            </div>
            <div className="col-md-6">
              <label className="form-label small mb-1">Email address *</label>
              <input type="email" className="form-control" placeholder="priya@studydesk.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="col-md-5">
              <label className="form-label small mb-1">Password *</label>
              <PasswordInput
                placeholder="Min 6 chars with letters & numbers"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                autoComplete="new-password"
                ariaLabel="Password"
              />
            </div>
            <div className="col-md-5">
              <label className="form-label small mb-1">Confirm password *</label>
              <PasswordInput
                placeholder="Re-enter password"
                value={form.confirmPassword}
                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                autoComplete="new-password"
                ariaLabel="Confirm password"
              />
            </div>
            <div className="col-md-2 d-flex align-items-end">
              <button type="button" className="btn btn-outline-secondary btn-sm w-100" onClick={fillGeneratedPassword}>
                Generate
              </button>
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Phone / Contact</label>
              <input className="form-control" placeholder="+91 ..." value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Department</label>
              <input className="form-control" placeholder="e.g. MCA" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Semester / Batch</label>
              <input className="form-control" placeholder="e.g. Semester 2" value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })} />
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Account role *</label>
              <select className="form-select" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                <option value="student">Student</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Account status</label>
              <select className="form-select" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
            <div className="col-md-4 d-flex align-items-end">
              <label className="form-check mb-2 small">
                <input
                  type="checkbox"
                  className="form-check-input"
                  checked={form.mustChangePassword}
                  onChange={(e) => setForm({ ...form, mustChangePassword: e.target.checked })}
                />
                <span className="form-check-label">Require password change on first login</span>
              </label>
            </div>
          </div>

          <div className="mt-4 d-flex gap-2">
            <button className="btn btn-primary" disabled={busy}>{busy ? 'Creating Account…' : 'Create Account'}</button>
            <button type="button" className="btn btn-outline-secondary" onClick={() => { setForm(INITIAL); setError(''); }}>Clear</button>
          </div>
        </form>
      </div>

      <div className="col-lg-5 d-flex flex-column gap-3">
        <div className="card card-body">
          <h2 className="h6 mb-1">Admin Registration Invitations</h2>
          <p className="small text-secondary mb-3">Generate single-use, expiring codes for new administrators to register at <code>/admin/register</code>.</p>
          <form className="row g-2 mb-2" onSubmit={handleGenerateInvite}>
            <div className="col-7">
              <input
                type="email"
                className="form-control form-control-sm"
                placeholder="Restrict to email (optional)"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
              />
            </div>
            <div className="col-5">
              <select className="form-select form-select-sm" value={inviteHours} onChange={(e) => setInviteHours(Number(e.target.value))}>
                <option value={1}>Expires in 1h</option>
                <option value={24}>Expires in 24h</option>
                <option value={72}>Expires in 72h</option>
              </select>
            </div>
            <div className="col-12">
              <button className="btn btn-outline-primary btn-sm w-100" disabled={inviteBusy}>
                {inviteBusy ? 'Generating…' : 'Generate Admin Invitation Code'}
              </button>
            </div>
          </form>

          {latestCode && (
            <div className="alert alert-success py-2 small mb-2">
              <div><strong>Copy now (shown once):</strong></div>
              <div className="d-flex justify-content-between align-items-center mt-1">
                <code>{latestCode}</code>
                <button
                  type="button"
                  className="btn btn-outline-success btn-sm py-0 px-2"
                  onClick={() => { navigator.clipboard.writeText(latestCode); toast('Copied invitation code.'); }}
                >
                  Copy
                </button>
              </div>
            </div>
          )}

          {invites.length > 0 && (
            <div style={{ maxHeight: 160, overflowY: 'auto' }}>
              {invites.slice(0, 6).map((inv) => {
                const expired = new Date(inv.expiresAt) <= new Date();
                const status = inv.usedAt ? 'Used' : inv.isRevoked ? 'Revoked' : expired ? 'Expired' : 'Active';
                return (
                  <div key={inv._id} className="border-top py-2 d-flex justify-content-between align-items-center small">
                    <div>
                      <code>••••{inv.codeHint}</code>
                      {inv.email && <span className="text-secondary ms-1">({inv.email})</span>}
                    </div>
                    <div className="d-flex align-items-center gap-2">
                      <span className={`badge bg-${status === 'Active' ? 'success' : 'secondary'}-subtle text-${status === 'Active' ? 'success' : 'secondary'}-emphasis`}>
                        {status}
                      </span>
                      {status === 'Active' && (
                        <button type="button" className="btn btn-outline-danger btn-sm py-0 px-2" onClick={() => revokeInvite(inv._id)}>
                          Revoke
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="card card-body flex-grow-1">
          <h2 className="h6 mb-2">Recently Created in This Session</h2>
          {createdList.length === 0 ? (
            <p className="small text-secondary mb-0">
              Accounts created here are stored in MongoDB with securely hashed passwords.
            </p>
          ) : (
            <div className="d-grid gap-2">
              {createdList.map((u) => (
                <div key={u._id} className="border rounded p-2 small">
                  <div className="d-flex justify-content-between">
                    <strong>{u.name}</strong>
                    <span className="pill text-capitalize">{u.role} · {u.status}</span>
                  </div>
                  <div className="text-secondary">{u.email}</div>
                  <div className="text-secondary mt-1">
                    Initial Password: <code>{u.tempPassword}</code>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
