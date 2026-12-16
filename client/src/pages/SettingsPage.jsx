import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext.jsx';
import { useFeedback } from '../components/Feedback.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import { validatePasswordStrength } from '../utils/validation.js';

export default function SettingsPage() {
  const { user, updateUser, logout } = useAuth();
  const { toast } = useFeedback();
  const navigate = useNavigate();

  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwBusy, setPwBusy] = useState(false);

  const [prefs, setPrefs] = useState({
    dailyGoalTasks: user?.dailyGoalTasks || 3,
    weeklyGoalHours: user?.weeklyGoalHours || 10,
    notificationPrefs: {
      assignments: user?.notificationPrefs?.assignments !== false,
      exams: user?.notificationPrefs?.exams !== false,
      announcements: user?.notificationPrefs?.announcements !== false,
      quizzes: user?.notificationPrefs?.quizzes !== false,
    },
  });
  const [prefBusy, setPrefBusy] = useState(false);

  async function savePassword(e) {
    e.preventDefault();
    if (!passwords.currentPassword || !passwords.newPassword) {
      return toast('Enter current and new password.', 'danger');
    }
    const pwErr = validatePasswordStrength(passwords.newPassword);
    if (pwErr) return toast(pwErr, 'danger');
    if (passwords.newPassword !== passwords.confirmPassword) {
      return toast('New passwords do not match.', 'danger');
    }
    setPwBusy(true);
    try {
      const res = await api.put('/auth/change-password', {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });
      if (res.data.user) updateUser(res.data.user);
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast('Password updated successfully.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not change password.', 'danger');
    } finally {
      setPwBusy(false);
    }
  }

  async function savePreferences(e) {
    e.preventDefault();
    setPrefBusy(true);
    try {
      const res = await api.put('/auth/profile', {
        name: user.name,
        email: user.email,
        dailyGoalTasks: prefs.dailyGoalTasks,
        weeklyGoalHours: prefs.weeklyGoalHours,
        notificationPrefs: prefs.notificationPrefs,
      });
      updateUser(res.data.user);
      toast('Settings saved.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not save settings.', 'danger');
    } finally {
      setPrefBusy(false);
    }
  }

  function handleLogout() {
    logout();
    navigate(user?.role === 'admin' ? '/admin/login' : '/login', { replace: true });
  }

  return (
    <div className="row g-3">
      <div className="col-lg-6">
        <form className="card card-body h-100" onSubmit={savePreferences} noValidate>
          <h2 className="h6 mb-3">Notification &amp; Goal Preferences</h2>
          {user?.role === 'student' && (
            <div className="row g-2 mb-3">
              <div className="col-6">
                <label className="form-label small mb-1">Daily task goal</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  className="form-control"
                  value={prefs.dailyGoalTasks}
                  onChange={(e) => setPrefs({ ...prefs, dailyGoalTasks: Number(e.target.value) })}
                />
              </div>
              <div className="col-6">
                <label className="form-label small mb-1">Weekly study hours goal</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  className="form-control"
                  value={prefs.weeklyGoalHours}
                  onChange={(e) => setPrefs({ ...prefs, weeklyGoalHours: Number(e.target.value) })}
                />
              </div>
            </div>
          )}

          <div className="small fw-medium text-secondary mb-2">Notification alerts</div>
          <div className="d-grid gap-2 mb-3">
            {[
              ['assignments', 'Assignment deadline & review alerts'],
              ['exams', 'Upcoming examination reminders'],
              ['announcements', 'Campus & admin announcements'],
              ['quizzes', 'New quiz notifications'],
            ].map(([key, label]) => (
              <label key={key} className="form-check small">
                <input
                  type="checkbox"
                  className="form-check-input"
                  checked={prefs.notificationPrefs[key]}
                  onChange={(e) => setPrefs({
                    ...prefs,
                    notificationPrefs: { ...prefs.notificationPrefs, [key]: e.target.checked },
                  })}
                />
                <span className="form-check-label">{label}</span>
              </label>
            ))}
          </div>

          <div className="mt-auto">
            <button className="btn btn-primary btn-sm" disabled={prefBusy}>{prefBusy ? 'Saving…' : 'Save Preferences'}</button>
          </div>
        </form>
      </div>

      <div className="col-lg-6">
        <form className="card card-body h-100" onSubmit={savePassword} noValidate>
          <h2 className="h6 mb-3">Change Password</h2>
          <div className="mb-3">
            <label className="form-label small mb-1">Current password</label>
            <PasswordInput
              placeholder="Enter current password"
              value={passwords.currentPassword}
              onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
              autoComplete="current-password"
              ariaLabel="Current password"
            />
          </div>
          <div className="mb-3">
            <label className="form-label small mb-1">New password</label>
            <PasswordInput
              placeholder="At least 6 chars with letters & numbers"
              value={passwords.newPassword}
              onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
              autoComplete="new-password"
              ariaLabel="New password"
            />
          </div>
          <div className="mb-3">
            <label className="form-label small mb-1">Confirm new password</label>
            <PasswordInput
              placeholder="Re-enter new password"
              value={passwords.confirmPassword}
              onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
              autoComplete="new-password"
              ariaLabel="Confirm new password"
            />
          </div>
          <div className="mt-auto">
            <button className="btn btn-primary btn-sm" disabled={pwBusy}>{pwBusy ? 'Updating…' : 'Update Password'}</button>
          </div>
        </form>
      </div>

      <div className="col-12">
        <div className="card card-body d-flex flex-row justify-content-between align-items-center">
          <div>
            <h2 className="h6 mb-1">Session &amp; Security</h2>
            <p className="small text-secondary mb-0">Signed in as <strong>{user?.email}</strong> ({user?.role}).</p>
          </div>
          <button className="btn btn-outline-danger btn-sm" onClick={handleLogout}>Secure Logout</button>
        </div>
      </div>
    </div>
  );
}
