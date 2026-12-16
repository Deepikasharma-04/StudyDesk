import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useFeedback } from '../components/Feedback.jsx';
import PasswordInput from '../components/PasswordInput.jsx';
import { isValidEmail, validatePasswordStrength } from '../utils/validation.js';

export default function Register() {
  const { registerStudent } = useAuth();
  const { toast } = useFeedback();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const upd = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!form.name.trim() || !form.email.trim() || !form.password || !form.confirm) {
      return setError('All fields are required.');
    }
    if (!isValidEmail(form.email)) {
      return setError('Please enter a valid email address.');
    }
    const pwErr = validatePasswordStrength(form.password);
    if (pwErr) {
      return setError(pwErr);
    }
    if (form.password !== form.confirm) {
      return setError('Passwords do not match.');
    }
    setBusy(true);
    try {
      await registerStudent(form.name.trim(), form.email.trim(), form.password);
      toast('Account created! Welcome to StudyDesk.');
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || (!err.response ? 'Cannot connect to the server. Make sure the backend is running.' : 'Registration failed. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center p-3">
      <div className="card card-body p-4" style={{ maxWidth: 420, width: '100%' }}>
        <span className="pill mb-1 d-inline-block align-self-start">Student Registration</span>
        <h1 className="h4 mb-3 fw-semibold">Create your account</h1>

        {error && <div className="alert alert-danger py-2 small">{error}</div>}

        <form onSubmit={handleSubmit} noValidate>
          <div className="mb-3">
            <label className="form-label small mb-1">Full name *</label>
            <input
              type="text"
              className="form-control"
              placeholder="Aarav Sharma"
              value={form.name}
              onChange={(e) => upd('name', e.target.value)}
              autoFocus
            />
          </div>
          <div className="mb-3">
            <label className="form-label small mb-1">Email address *</label>
            <input
              type="email"
              className="form-control"
              placeholder="you@example.com"
              value={form.email}
              onChange={(e) => upd('email', e.target.value)}
            />
          </div>
          <div className="mb-3">
            <label className="form-label small mb-1">Password *</label>
            <PasswordInput
              placeholder="At least 6 chars with letters & numbers"
              value={form.password}
              onChange={(e) => upd('password', e.target.value)}
              autoComplete="new-password"
              ariaLabel="Password"
            />
            <div className="form-text small">Use at least 6 characters including a letter and a number.</div>
          </div>
          <div className="mb-3">
            <label className="form-label small mb-1">Confirm password *</label>
            <PasswordInput
              placeholder="Re-enter password"
              value={form.confirm}
              onChange={(e) => upd('confirm', e.target.value)}
              autoComplete="new-password"
              ariaLabel="Confirm password"
            />
          </div>
          <button className="btn btn-primary w-100" disabled={busy}>
            {busy ? 'Creating account…' : 'Register'}
          </button>
        </form>

        <div className="border-top mt-3 pt-3 text-center small">
          Already have an account? <Link to="/login" className="text-decoration-none">Sign in</Link>
        </div>
      </div>
    </div>
  );
}
