import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export function ProtectedRoute({ role, allowTempPassword = false, children }) {
  const { user, authLoading } = useAuth();

  if (authLoading) {
    return (
      <div className="min-vh-100 d-flex align-items-center justify-content-center p-4">
        <div className="text-secondary">Checking session…</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to={role === 'admin' ? '/admin/login' : '/login'} replace />;
  }

  if (user.mustChangePassword && !allowTempPassword) {
    return <Navigate to="/change-password" replace />;
  }

  if (!user.mustChangePassword && allowTempPassword) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/'} replace />;
  }

  if (role && user.role !== role) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/'} replace />;
  }

  return children;
}

export function GuestRoute({ children }) {
  const { user, authLoading } = useAuth();

  if (authLoading) {
    return (
      <div className="min-vh-100 d-flex align-items-center justify-content-center p-4">
        <div className="text-secondary">Loading…</div>
      </div>
    );
  }

  if (user) {
    if (user.mustChangePassword) {
      return <Navigate to="/change-password" replace />;
    }
    return <Navigate to={user.role === 'admin' ? '/admin' : '/'} replace />;
  }

  return children;
}
