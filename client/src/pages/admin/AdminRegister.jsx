import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { useFeedback } from '../../components/Feedback.jsx';
import PasswordInput from '../../components/PasswordInput.jsx';
import { isValidEmail, validatePasswordStrength } from '../../utils/validation.js';

export default function AdminRegister() {
  const { toast } = useFeedback();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const upd = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!form.name.trim() || !form.email.trim() || !form.password || !form.confirmPassword) {
      return setError('Full name, email address, password, and confirm password are required.');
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
      const res = await api.post('/auth/admin-register', {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
      });
      toast(res.data.message || 'Admin account created successfully.');
      navigate('/admin/login', { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
        (!err.response ? 'Cannot connect to the server. Make sure the backend is running.' : 'Admin registration failed.')
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center p-3">
      <div className="card card-body p-4" style={{ maxWidth: 440, width: '100%', borderTop: '4px solid #0F766E' }}>
        <div className="d-flex align-items-center justify-content-between mb-3">
          <div>
            <span className="pill mb-1 d-inline-block">Admin Registration</span>
            <h1 className="h4 mb-0 fw-semibold">Create Admin Account</h1>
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
            <label className="form-label small mb-1" htmlFor="adm-reg-name">Full Name *</label>
            <input
              id="adm-reg-name"
              type="text"
              className="form-control"
              placeholder="Dr. Meera Iyer"
              value={form.name}
              onChange={(e) => upd('name', e.target.value)}
              autoFocus
            />
          </div>
          <div className="mb-3">
            <label className="form-label small mb-1" htmlFor="adm-reg-email">Email Address *</label>
            <input
              id="adm-reg-email"
              type="email"
              className="form-control"
              placeholder="admin@studydesk.com"
              value={form.email}
              onChange={(e) => upd('email', e.target.value)}
            />
          </div>
          <div className="mb-3">
            <label className="form-label small mb-1" htmlFor="adm-reg-password">Password *</label>
            <PasswordInput
              id="adm-reg-password"
              placeholder="At least 6 chars with letters & numbers"
              value={form.password}
              onChange={(e) => upd('password', e.target.value)}
              autoComplete="new-password"
              ariaLabel="Password"
            />
          </div>
          <div className="mb-3">
            <label className="form-label small mb-1" htmlFor="adm-reg-confirm">Confirm Password *</label>
            <PasswordInput
              id="adm-reg-confirm"
              placeholder="Re-enter password"
              value={form.confirmPassword}
              onChange={(e) => upd('confirmPassword', e.target.value)}
              autoComplete="new-password"
              ariaLabel="Confirm Password"
            />
          </div>
          <button className="btn btn-primary w-100" disabled={busy}>
            {busy ? 'Creating Account…' : 'Create Account'}
          </button>
        </form>

        <div className="border-top mt-3 pt-3 d-flex justify-content-between align-items-center small">
          <span>
            Already have an account? <Link to="/admin/login" className="text-decoration-none">Login</Link>
          </span>
          <Link to="/login" className="text-decoration-none text-secondary">Student Login</Link>
        </div>
      </div>
    </div>
  );
}
