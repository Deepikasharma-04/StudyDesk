import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useFeedback } from '../components/Feedback.jsx';

const TYPE_TONE = {
  assignment: 'warning',
  exam: 'danger',
  announcement: 'primary',
  material: 'info',
  quiz: 'success',
  account: 'secondary',
  feedback: 'success',
};

export default function NotificationsPage() {
  const { toast } = useFeedback();
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/notifications');
      setItems(res.data.notifications || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch {
      toast('Could not load notifications.', 'danger');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const visible = useMemo(() => items
    .filter((n) => (!typeFilter || n.type === typeFilter))
    .filter((n) => (!unreadOnly || !n.isRead)), [items, typeFilter, unreadOnly]);

  async function markRead(id) {
    try {
      await api.patch(`/notifications/${id}/read`);
      setItems((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(c - 1, 0));
      window.dispatchEvent(new Event('sd-notifications-updated'));
    } catch {
      toast('Could not update notification.', 'danger');
    }
  }

  async function markAllRead() {
    try {
      await api.patch('/notifications/read-all');
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      window.dispatchEvent(new Event('sd-notifications-updated'));
      toast('All notifications marked as read.');
    } catch {
      toast('Could not mark all as read.', 'danger');
    }
  }

  async function removeOne(id) {
    try {
      await api.delete(`/notifications/${id}`);
      const target = items.find((n) => n._id === id);
      setItems((prev) => prev.filter((n) => n._id !== id));
      if (target && !target.isRead) {
        setUnreadCount((c) => Math.max(c - 1, 0));
        window.dispatchEvent(new Event('sd-notifications-updated'));
      }
    } catch {
      toast('Could not delete notification.', 'danger');
    }
  }

  if (loading) return <div className="skeleton" />;

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 mb-3 align-items-center">
        <span className="pill">Unread: {unreadCount}</span>
        <select className="form-select form-select-sm w-auto" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="">All types</option>
          <option value="assignment">Assignments</option>
          <option value="exam">Exams</option>
          <option value="announcement">Announcements</option>
          <option value="material">Materials</option>
          <option value="quiz">Quizzes</option>
          <option value="account">Account</option>
          <option value="feedback">Feedback</option>
        </select>
        <button className={`btn btn-sm ${unreadOnly ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setUnreadOnly((v) => !v)}>
          Unread only
        </button>
        {unreadCount > 0 && (
          <button className="btn btn-outline-success btn-sm ms-auto" onClick={markAllRead}>Mark All as Read</button>
        )}
      </div>

      {visible.length === 0 ? (
        <div className="empty">
          <div className="empty-ic">🔔</div>
          <h2 className="h6 mb-1">You&rsquo;re all caught up</h2>
          <p className="small text-secondary mb-0">No notifications match the current filter.</p>
        </div>
      ) : (
        <div className="d-grid gap-2">
          {visible.map((n) => (
            <div key={n._id} className={`card card-body ${!n.isRead ? 'border-primary' : ''}`}>
              <div className="d-flex justify-content-between align-items-start gap-2">
                <div>
                  <div className="d-flex align-items-center gap-2 mb-1">
                    <span className={`badge bg-${TYPE_TONE[n.type] || 'secondary'}-subtle text-${TYPE_TONE[n.type] || 'secondary'}-emphasis text-capitalize`}>
                      {n.type}
                    </span>
                    <span className="fw-medium small">{n.title}</span>
                    {!n.isRead && <span className="badge bg-primary" style={{ fontSize: 10 }}>New</span>}
                  </div>
                  <div className="small text-secondary">{n.message}</div>
                  <div className="small text-secondary mt-1">{new Date(n.createdAt).toLocaleString('en-IN')}</div>
                </div>
                <div className="d-flex gap-2 text-nowrap">
                  {n.link && (
                    <Link to={n.link} className="btn btn-outline-primary btn-sm" onClick={() => !n.isRead && markRead(n._id)}>
                      Open
                    </Link>
                  )}
                  {!n.isRead && (
                    <button className="btn btn-outline-secondary btn-sm" onClick={() => markRead(n._id)}>Mark Read</button>
                  )}
                  <button className="btn btn-outline-danger btn-sm" onClick={() => removeOne(n._id)}>Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
