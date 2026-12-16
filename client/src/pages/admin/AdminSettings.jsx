import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import PasswordInput from '../../components/PasswordInput.jsx';
import { isValidEmail, validatePasswordStrength } from '../../utils/validation.js';

export default function AdminSettings() {
  const { user, updateUser, logout } = useAuth();
  const { toast } = useFeedback();
  const navigate = useNavigate();

  const [profile, setProfile] = useState({ name: user?.name || '', email: user?.email || '' });
  const [profileBusy, setProfileBusy] = useState(false);

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwBusy, setPwBusy] = useState(false);

  async function saveProfile(e) {
    e.preventDefault();
    if (!profile.name.trim() || !profile.email.trim()) {
      return toast('Name and email are required.', 'danger');
    }
    if (!isValidEmail(profile.email)) {
      return toast('Please enter a valid email address.', 'danger');
    }
    setProfileBusy(true);
    try {
      const res = await api.put('/auth/profile', {
        name: profile.name.trim(),
        email: profile.email.trim(),
      });
      updateUser(res.data.user);
      toast('Profile updated successfully.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not update profile.', 'danger');
    } finally {
      setProfileBusy(false);
    }
  }

  async function savePassword(e) {
    e.preventDefault();
    if (!passwords.currentPassword || !passwords.newPassword) {
      return toast('Enter current and new password.', 'danger');
    }
    const pwErr = validatePasswordStrength(passwords.newPassword);
    if (pwErr) {
      return toast(pwErr, 'danger');
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      return toast('New passwords do not match.', 'danger');
    }
    setPwBusy(true);
    try {
      await api.put('/auth/change-password', {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast('Password changed successfully.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not change password.', 'danger');
    } finally {
      setPwBusy(false);
    }
  }

  function handleLogout() {
    logout();
    navigate('/admin/login', { replace: true });
  }

  return (
    <div className="row g-3">
      <div className="col-lg-6">
        <form className="card card-body h-100" onSubmit={saveProfile} noValidate>
          <h2 className="h6 mb-3">Admin Profile</h2>
          <div className="mb-3">
            <label className="form-label small mb-1">Name</label>
            <input
              type="text"
              className="form-control"
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
            />
          </div>
          <div className="mb-3">
            <label className="form-label small mb-1">Email</label>
            <input
              type="email"
              className="form-control"
              value={profile.email}
              onChange={(e) => setProfile({ ...profile, email: e.target.value })}
            />
          </div>
          <div className="mb-3 small text-secondary">
            Role: <span className="pill text-capitalize">{user?.role}</span>
          </div>
          <div className="mt-auto">
            <button className="btn btn-primary btn-sm" disabled={profileBusy}>
              {profileBusy ? 'Saving…' : 'Save Profile'}
            </button>
          </div>
        </form>
      </div>

      <div className="col-lg-6">
        <form className="card card-body h-100" onSubmit={savePassword} noValidate>
          <h2 className="h6 mb-3">Change Password</h2>
          <div className="mb-3">
            <label className="form-label small mb-1">Current password</label>
            <PasswordInput
              value={passwords.currentPassword}
              onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
              autoComplete="current-password"
              ariaLabel="Current password"
            />
          </div>
          <div className="mb-3">
            <label className="form-label small mb-1">New password</label>
            <PasswordInput
              placeholder="Minimum 6 characters"
              value={passwords.newPassword}
              onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
              autoComplete="new-password"
              ariaLabel="New password"
            />
          </div>
          <div className="mb-3">
            <label className="form-label small mb-1">Confirm new password</label>
            <PasswordInput
              value={passwords.confirmPassword}
              onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
              autoComplete="new-password"
              ariaLabel="Confirm new password"
            />
          </div>
          <div className="mt-auto">
            <button className="btn btn-primary btn-sm" disabled={pwBusy}>
              {pwBusy ? 'Updating…' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>

      <div className="col-12">
        <div className="card card-body d-flex flex-row justify-content-between align-items-center">
          <div>
            <h2 className="h6 mb-1">Session</h2>
            <p className="small text-secondary mb-0">Sign out of the StudyDesk Admin Panel on this device.</p>
          </div>
          <button className="btn btn-outline-danger btn-sm" onClick={handleLogout}>Logout</button>
        </div>
      </div>
    </div>
  );
}
