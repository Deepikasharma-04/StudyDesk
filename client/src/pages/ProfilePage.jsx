import { useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext.jsx';
import { useFeedback } from '../components/Feedback.jsx';
import { isValidEmail } from '../utils/validation.js';

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const { toast } = useFeedback();

  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    department: user?.department || '',
    semester: user?.semester || '',
    avatarUrl: user?.avatarUrl || '',
  });
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5000';
  const avatarSrc = (user?.avatarUrl || form.avatarUrl)
    ? ((user?.avatarUrl || form.avatarUrl).startsWith('http') ? (user?.avatarUrl || form.avatarUrl) : `${apiBase}${user?.avatarUrl || form.avatarUrl}`)
    : '';
  const initials = (user?.name || 'U').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

  async function saveProfile(e) {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) {
      return toast('Name and email are required.', 'danger');
    }
    if (!isValidEmail(form.email)) {
      return toast('Please enter a valid email address.', 'danger');
    }
    setBusy(true);
    try {
      const res = await api.put('/auth/profile', {
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        department: form.department.trim(),
        semester: form.semester.trim(),
        avatarUrl: form.avatarUrl.trim(),
      });
      updateUser(res.data.user);
      toast('Profile updated successfully.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not update profile.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function handleAvatarUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('avatar', file);
      const res = await api.post('/auth/avatar', fd);
      updateUser(res.data.user);
      setForm((prev) => ({ ...prev, avatarUrl: res.data.user.avatarUrl || '' }));
      toast('Profile picture updated!');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not upload photo.', 'danger');
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="row g-3">
      <div className="col-lg-4">
        <div className="card card-body text-center h-100">
          <div className="mx-auto mb-3 d-flex align-items-center justify-content-center rounded-circle text-white fw-semibold" style={{ width: 96, height: 96, background: '#0F766E', fontSize: 28, overflow: 'hidden' }}>
            {avatarSrc ? <img src={avatarSrc} alt={user?.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : initials}
          </div>
          <h2 className="h5 mb-1">{user?.name}</h2>
          <div className="small text-secondary mb-2">{user?.email}</div>
          <div className="mb-3">
            <span className="pill text-capitalize me-1">{user?.role}</span>
            <span className={`badge bg-${user?.isActive ? 'success' : 'secondary'}-subtle text-${user?.isActive ? 'success' : 'secondary'}-emphasis`}>
              {user?.status || (user?.isActive ? 'Active' : 'Inactive')}
            </span>
          </div>
          <label className="btn btn-outline-primary btn-sm">
            {uploading ? 'Uploading…' : 'Upload Profile Picture'}
            <input type="file" hidden accept=".png,.jpg,.jpeg,.webp" onChange={handleAvatarUpload} disabled={uploading} />
          </label>
          <div className="small text-secondary mt-2">PNG, JPG, or WEBP up to 2MB</div>
        </div>
      </div>

      <div className="col-lg-8">
        <form className="card card-body h-100" onSubmit={saveProfile} noValidate>
          <h2 className="h6 mb-3">Personal &amp; Academic Details</h2>
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label small mb-1">Full name *</label>
              <input className="form-control" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="col-md-6">
              <label className="form-label small mb-1">Email address *</label>
              <input type="email" className="form-control" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Phone / Contact</label>
              <input className="form-control" placeholder="+91 ..." value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Department / Program</label>
              <input className="form-control" placeholder="e.g. MCA / B.Tech CS" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Semester / Year</label>
              <input className="form-control" placeholder="e.g. Semester 2" value={form.semester} onChange={(e) => setForm({ ...form, semester: e.target.value })} />
            </div>
            <div className="col-12">
              <label className="form-label small mb-1">Avatar Image URL (optional)</label>
              <input className="form-control" placeholder="https://..." value={form.avatarUrl} onChange={(e) => setForm({ ...form, avatarUrl: e.target.value })} />
            </div>
          </div>
          <div className="mt-3">
            <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Save Profile'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
