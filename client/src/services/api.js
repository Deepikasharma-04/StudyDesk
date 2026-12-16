import axios from 'axios';

const api = axios.create({
  baseURL: (import.meta.env.VITE_API_URL || 'http://localhost:5000') + '/api',
});

api.interceptors.request.use((config) => {
  try {
    const token = localStorage.getItem('sd-token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // ignore storage errors
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const isAuthAttempt = url.includes('/auth/login') || url.includes('/auth/admin-login') || url.includes('/auth/register');
    if (status === 401 && !isAuthAttempt) {
      try {
        localStorage.removeItem('sd-token');
        localStorage.removeItem('sd-user');
      } catch {
        // ignore
      }
      window.dispatchEvent(new Event('sd-auth-expired'));
    }
    return Promise.reject(error);
  }
);

export default api;
