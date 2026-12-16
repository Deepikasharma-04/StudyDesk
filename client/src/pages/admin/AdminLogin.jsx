import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFeedback } from '../../components/Feedback.jsx';
import PasswordInput from '../../components/PasswordInput.jsx';

export default function AdminLogin() {
  const { loginAdmin } = useAuth();
  const { toast } = useFeedback();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      return setError('Please enter admin email and password.');
    }
    setBusy(true);
    try {
      await loginAdmin(email.trim(), password);
      toast('Signed in to Admin Panel.');
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || (!err.response ? 'Cannot connect to the server. Make sure the backend is running.' : 'Admin login failed.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center p-3">
      <div className="card card-body p-4" style={{ maxWidth: 420, width: '100%', borderTop: '4px solid #0F766E' }}>
        <div className="d-flex align-items-center justify-content-between mb-3">
          <div>
            <span className="pill mb-1 d-inline-block">Admin Panel</span>
            <h1 className="h4 mb-0 fw-semibold">StudyDesk Admin Login</h1>
          </div>
          <div className="ico" style={{ background: 'rgba(15,118,110,.14)', color: '#0F766E' }}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            </svg>
          </div>
        </div>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}

        <form onSubmit={handleSubmit} noValidate>
          <div className="mb-3">
            <label className="form-label small mb-1">Admin email</label>
            <input
              type="email"
              className="form-control"
              placeholder="admin@studydesk.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus
            />
          </div>
          <div className="mb-3">
            <label className="form-label small mb-1">Password</label>
            <PasswordInput
              placeholder="Enter admin password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              ariaLabel="Admin password"
            />
          </div>
          <button className="btn btn-primary w-100" disabled={busy}>
            {busy ? 'Verifying…' : 'Sign in to Admin Panel'}
          </button>
        </form>

        <div className="border-top mt-3 pt-3 text-center small d-grid gap-2">
          <div>
            Don&apos;t have an account? <Link to="/admin/register" className="text-decoration-none fw-medium">Create Admin Account</Link>
          </div>
          <Link to="/login" className="text-decoration-none text-secondary">← Back to Student Login</Link>
        </div>
      </div>
    </div>
  );
}
