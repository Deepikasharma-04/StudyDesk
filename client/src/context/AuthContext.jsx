import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext();
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('sd-user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [authLoading, setAuthLoading] = useState(() => {
    try {
      return Boolean(localStorage.getItem('sd-token'));
    } catch {
      return false;
    }
  });

  const persistSession = useCallback((token, userData) => {
    try {
      if (token) localStorage.setItem('sd-token', token);
      if (userData) localStorage.setItem('sd-user', JSON.stringify(userData));
    } catch {
      // ignore storage errors
    }
    setUser(userData);
  }, []);

  const logout = useCallback(() => {
    try {
      localStorage.removeItem('sd-token');
      localStorage.removeItem('sd-user');
    } catch {
      // ignore
    }
    setUser(null);
  }, []);

  useEffect(() => {
    let active = true;
    let token = null;
    try {
      token = localStorage.getItem('sd-token');
    } catch {
      token = null;
    }

    if (!token) {
      setAuthLoading(false);
      return undefined;
    }

    api.get('/auth/me')
      .then((res) => {
        if (active) persistSession(token, res.data.user);
      })
      .catch(() => {
        if (active) logout();
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => { active = false; };
  }, [persistSession, logout]);

  useEffect(() => {
    const onExpired = () => logout();
    window.addEventListener('sd-auth-expired', onExpired);
    return () => window.removeEventListener('sd-auth-expired', onExpired);
  }, [logout]);

  const loginStudent = useCallback(async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    persistSession(res.data.token, res.data.user);
    return res.data.user;
  }, [persistSession]);

  const registerStudent = useCallback(async (name, email, password) => {
    const res = await api.post('/auth/register', { name, email, password });
    persistSession(res.data.token, res.data.user);
    return res.data.user;
  }, [persistSession]);

  const loginAdmin = useCallback(async (email, password) => {
    const res = await api.post('/auth/admin-login', { email, password });
    persistSession(res.data.token, res.data.user);
    return res.data.user;
  }, [persistSession]);

  const updateUser = useCallback((userData) => {
    try {
      localStorage.setItem('sd-user', JSON.stringify(userData));
    } catch {
      // ignore
    }
    setUser(userData);
  }, []);

  return (
    <AuthContext.Provider value={{ user, authLoading, loginStudent, registerStudent, loginAdmin, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}
