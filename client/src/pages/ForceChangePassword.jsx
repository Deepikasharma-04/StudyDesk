import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext.jsx';
import { useFeedback } from '../components/Feedback.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import { validatePasswordStrength } from '../utils/validation.js';

export default function ForceChangePassword() {
  const { user, updateUser, logout } = useAuth();
  const { toast } = useFeedback();
  const navigate = useNavigate();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!form.currentPassword || !form.newPassword || !form.confirmPassword) {
      return setError('All password fields are required.');
    }
    const pwErr = validatePasswordStrength(form.newPassword);
    if (pwErr) return setError(pwErr);
    if (form.newPassword !== form.confirmPassword) {
      return setError('New passwords do not match.');
    }

    setBusy(true);
    try {
      const res = await api.put('/auth/change-password', {
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      if (res.data.user) {
        updateUser(res.data.user);
      } else {
        updateUser({ ...user, mustChangePassword: false });
      }
      toast('Password updated. Continuing to your dashboard.');
      navigate(user?.role === 'admin' ? '/admin' : '/', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center p-3">
      <div className="card card-body p-4" style={{ maxWidth: 440, width: '100%', borderTop: '4px solid #0F766E' }}>
        <span className="pill mb-1 d-inline-block align-self-start">Password Update Required</span>
        <h1 className="h4 mb-1 fw-semibold">Set a new password</h1>
        <p className="text-secondary small mb-3">
          Your password was reset by an administrator. Please set a new personal password before continuing.
        </p>

        {error && <div className="alert alert-danger py-2 small">{error}</div>}

        <form onSubmit={handleSubmit} noValidate>
          <div className="mb-3">
            <label className="form-label small mb-1">Temporary password *</label>
            <PasswordInput
              value={form.currentPassword}
              onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
              autoFocus
              autoComplete="current-password"
              ariaLabel="Temporary password"
            />
          </div>
          <div className="mb-3">
            <label className="form-label small mb-1">New password *</label>
            <PasswordInput
              placeholder="At least 6 chars with letters & numbers"
              value={form.newPassword}
              onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
              autoComplete="new-password"
              ariaLabel="New password"
            />
          </div>
          <div className="mb-3">
            <label className="form-label small mb-1">Confirm new password *</label>
            <PasswordInput
              placeholder="Re-enter new password"
              value={form.confirmPassword}
              onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
              autoComplete="new-password"
              ariaLabel="Confirm new password"
            />
          </div>
          <button className="btn btn-primary w-100 mb-2" disabled={busy}>
            {busy ? 'Updating…' : 'Update Password & Continue'}
          </button>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm w-100"
            onClick={() => {
              logout();
              navigate(user?.role === 'admin' ? '/admin/login' : '/login', { replace: true });
            }}
          >
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}
