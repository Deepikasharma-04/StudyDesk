import { useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext.jsx';
import { useFeedback } from './Feedback.jsx';
import PasswordInput from './PasswordInput.jsx';
import { isValidEmail, validatePasswordStrength } from '../utils/validation.js';

export default function StudentProfileModal({ onClose }) {
  const { user, updateUser } = useAuth();
  const { toast } = useFeedback();
  const [tab, setTab] = useState('profile');
  const [profile, setProfile] = useState({ name: user?.name || '', email: user?.email || '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [busy, setBusy] = useState(false);

  async function saveProfile(e) {
    e.preventDefault();
    if (!profile.name.trim() || !profile.email.trim()) {
      return toast('Name and email are required.', 'danger');
    }
    if (!isValidEmail(profile.email)) {
      return toast('Please enter a valid email address.', 'danger');
    }
    setBusy(true);
    try {
      const res = await api.put('/auth/profile', {
        name: profile.name.trim(),
        email: profile.email.trim(),
      });
      updateUser(res.data.user);
      toast('Profile updated.');
      onClose();
    } catch (err) {
      toast(err.response?.data?.message || 'Could not update profile.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function savePassword(e) {
    e.preventDefault();
    if (!pw.currentPassword || !pw.newPassword || !pw.confirmPassword) {
      return toast('All password fields are required.', 'danger');
    }
    const pwErr = validatePasswordStrength(pw.newPassword);
    if (pwErr) return toast(pwErr, 'danger');
    if (pw.newPassword !== pw.confirmPassword) {
      return toast('New passwords do not match.', 'danger');
    }
    setBusy(true);
    try {
      await api.put('/auth/change-password', {
        currentPassword: pw.currentPassword,
        newPassword: pw.newPassword,
      });
      setPw({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast('Password changed successfully.');
      onClose();
    } catch (err) {
      toast(err.response?.data?.message || 'Could not change password.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="card card-body" style={{ maxWidth: 440, width: '100%' }} onClick={(e) => e.stopPropagation()}>
        <div className="d-flex justify-content-between align-items-center mb-3">
          <div>
            <h2 className="h6 mb-0">My Account</h2>
            <small className="text-secondary">{user?.email}</small>
          </div>
          <button type="button" className="btn-close btn-sm" aria-label="Close" onClick={onClose} />
        </div>

        <div className="btn-group btn-group-sm mb-3">
          <button
            type="button"
            className={`btn ${tab === 'profile' ? 'btn-primary' : 'btn-outline-secondary'}`}
            onClick={() => setTab('profile')}
          >
            Profile Info
          </button>
          <button
            type="button"
            className={`btn ${tab === 'password' ? 'btn-primary' : 'btn-outline-secondary'}`}
            onClick={() => setTab('password')}
          >
            Change Password
          </button>
        </div>

        {tab === 'profile' ? (
          <form onSubmit={saveProfile} noValidate>
            <div className="mb-3">
              <label className="form-label small mb-1">Full name</label>
              <input
                type="text"
                className="form-control"
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              />
            </div>
            <div className="mb-3">
              <label className="form-label small mb-1">Email address</label>
              <input
                type="email"
                className="form-control"
                value={profile.email}
                onChange={(e) => setProfile({ ...profile, email: e.target.value })}
              />
            </div>
            <div className="d-flex justify-content-end gap-2">
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onClose}>Cancel</button>
              <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Save Profile'}</button>
            </div>
          </form>
        ) : (
          <form onSubmit={savePassword} noValidate>
            <div className="mb-3">
              <label className="form-label small mb-1">Current password</label>
              <PasswordInput
                value={pw.currentPassword}
                onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })}
                autoComplete="current-password"
                ariaLabel="Current password"
              />
            </div>
            <div className="mb-3">
              <label className="form-label small mb-1">New password</label>
              <PasswordInput
                placeholder="At least 6 chars with letters & numbers"
                value={pw.newPassword}
                onChange={(e) => setPw({ ...pw, newPassword: e.target.value })}
                autoComplete="new-password"
                ariaLabel="New password"
              />
            </div>
            <div className="mb-3">
              <label className="form-label small mb-1">Confirm new password</label>
              <PasswordInput
                value={pw.confirmPassword}
                onChange={(e) => setPw({ ...pw, confirmPassword: e.target.value })}
                autoComplete="new-password"
                ariaLabel="Confirm new password"
              />
            </div>
            <div className="d-flex justify-content-end gap-2">
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onClose}>Cancel</button>
              <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Updating…' : 'Update Password'}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
