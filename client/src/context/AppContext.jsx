import { createContext, useCallback, useContext, useEffect, useReducer } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext.jsx';

const Ctx = createContext();
export const useApp = () => useContext(Ctx);
const KEYS = ['subjects', 'assignments', 'tasks', 'notes', 'announcements'];
const INITIAL = { subjects: [], assignments: [], tasks: [], notes: [], announcements: [], loading: false, error: '' };

function reducer(s, a) {
  switch (a.type) {
    case 'LOADING': return { ...s, loading: true, error: '' };
    case 'RESET': return INITIAL;
    case 'SET': return { ...s, [a.key]: a.data };
    case 'ADD': return { ...s, [a.key]: [a.data, ...s[a.key]] };
    case 'UPDATE': return { ...s, [a.key]: s[a.key].map((i) => (i._id === a.data._id ? a.data : i)) };
    case 'DELETE': return { ...s, [a.key]: s[a.key].filter((i) => i._id !== a.id) };
    case 'DONE': return { ...s, loading: false, error: a.error || '' };
    default: return s;
  }
}

export function AppProvider({ children }) {
  const { user } = useAuth();
  const [state, dispatch] = useReducer(reducer, INITIAL);

  const loadAll = useCallback(async () => {
    if (!user || user.role !== 'student') {
      dispatch({ type: 'RESET' });
      return;
    }
    dispatch({ type: 'LOADING' });
    try {
      await Promise.all(
        KEYS.map((k) => api.get('/' + k).then((r) => dispatch({ type: 'SET', key: k, data: r.data })))
      );
      dispatch({ type: 'DONE' });
    } catch {
      dispatch({ type: 'DONE', error: 'Could not reach the server. Check VITE_API_URL.' });
    }
  }, [user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const save = useCallback(async (key, item) => {
    const { _id, createdAt, updatedAt, __v, user: _u, createdBy: _cb, isShared: _is, ...body } = item;
    const res = _id ? await api.put(`/${key}/${_id}`, body) : await api.post('/' + key, body);
    dispatch({ type: _id ? 'UPDATE' : 'ADD', key, data: res.data });
    return res.data;
  }, []);

  const remove = useCallback(async (key, id) => {
    await api.delete(`/${key}/${id}`);
    dispatch({ type: 'DELETE', key, id });
  }, []);

  return <Ctx.Provider value={{ state, save, remove, refresh: loadAll }}>{children}</Ctx.Provider>;
}
