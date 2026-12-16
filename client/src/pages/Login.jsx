import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useFeedback } from '../components/Feedback.jsx';
import PasswordInput from '../components/PasswordInput.jsx';

export default function Login() {
  const { loginStudent } = useAuth();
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
      return setError('Please enter your email and password.');
    }
    setBusy(true);
    try {
      await loginStudent(email.trim(), password);
      toast('Welcome back!');
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || (!err.response ? 'Cannot connect to the server. Make sure the backend is running.' : 'Could not log in. Please check your credentials.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center p-3">
      <div className="card card-body p-4" style={{ maxWidth: 420, width: '100%' }}>
        <div className="d-flex align-items-center justify-content-between mb-3">
          <div>
            <span className="pill mb-1 d-inline-block">Student Portal</span>
            <h1 className="h4 mb-0 fw-semibold">Sign in to StudyDesk</h1>
          </div>
          <div className="ico" style={{ background: 'rgba(15,118,110,.12)', color: '#0F766E' }}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 19.5V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z" />
            </svg>
          </div>
        </div>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}

        <form onSubmit={handleSubmit} noValidate>
          <div className="mb-3">
            <label className="form-label small mb-1">Email address</label>
            <input
              type="email"
              className="form-control"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus
            />
          </div>
          <div className="mb-3">
            <label className="form-label small mb-1">Password</label>
            <PasswordInput
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              ariaLabel="Password"
            />
          </div>
          <button className="btn btn-primary w-100" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div className="border-top mt-3 pt-3 d-flex justify-content-between align-items-center small">
          <Link to="/register" className="text-decoration-none">Create student account</Link>
          <Link to="/admin/login" className="text-decoration-none text-secondary">Admin Login →</Link>
        </div>
      </div>
    </div>
  );
}
