import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  BookOpen,
  ClipboardList,
  Clock,
  FileQuestion,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Moon,
  Settings,
  ShieldCheck,
  Sun,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../services/api';

const ADMIN_GROUPS = [
  {
    section: 'Management',
    items: [
      ['/admin', 'Overview', LayoutDashboard],
      ['/admin/students', 'Students', Users],
      ['/admin/create-account', 'Create Account', UserPlus],
      ['/admin/subjects', 'Subjects and Courses', BookOpen],
      ['/admin/assignments', 'Assignments', ClipboardList],
      ['/admin/quizzes', 'Quiz Management', FileQuestion],
    ],
  },
  {
    section: 'Operations',
    items: [
      ['/admin/attendance', 'Attendance', UserCheck],
      ['/admin/timetable', 'Timetable', Clock],
      ['/admin/announcements', 'Announcements', Megaphone],
      ['/admin/reports', 'Performance Reports', BarChart3],
      ['/admin/feedback', 'Feedback', MessageSquare],
    ],
  },
  {
    section: 'Account',
    items: [
      ['/admin/notifications', 'Notifications', Bell],
      ['/admin/profile', 'Admin Profile', UserCog],
      ['/admin/settings', 'Settings', Settings],
    ],
  },
];

const ALL_ADMIN_LINKS = ADMIN_GROUPS.flatMap((g) => g.items);

export default function AdminLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem('sd-theme') === 'dark'; } catch { return false; }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-bs-theme', dark ? 'dark' : 'light');
    try { localStorage.setItem('sd-theme', dark ? 'dark' : 'light'); } catch { /* ignore */ }
  }, [dark]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    let active = true;
    api.get('/notifications')
      .then((res) => { if (active) setUnreadCount(res.data.unreadCount || 0); })
      .catch(() => {});
    return () => { active = false; };
  }, [pathname]);

  const title = pathname.startsWith('/admin/users')
    ? 'Student & User Management'
    : (ALL_ADMIN_LINKS.find(([p]) => (p === '/admin' ? pathname === '/admin' : pathname.startsWith(p))) || [0, 'Admin Panel'])[1];
  const initials = (user?.name || 'AD').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

  function handleLogout() {
    logout();
    navigate('/admin/login', { replace: true });
  }

  const sidebarBody = (isMobile = false) => (
    <>
      <div className="d-flex align-items-center justify-content-between mb-2 px-2 pb-2 border-bottom border-secondary-subtle flex-shrink-0">
        <div className="d-flex align-items-center gap-2 min-w-0">
          <Link to="/admin" className="text-white text-decoration-none fw-semibold fs-5">StudyDesk</Link>
          <span className="badge" style={{ background: 'rgba(20,184,166,.2)', color: '#5EEAD4', fontSize: 11 }}>Admin</span>
        </div>
        {isMobile && (
          <button type="button" className="btn btn-link text-light p-1" aria-label="Close sidebar" onClick={() => setMobileOpen(false)}>
            <X size={18} />
          </button>
        )}
      </div>

      <nav className="sidebar-scroll pe-1" aria-label="Admin navigation">
        {ADMIN_GROUPS.map((group) => (
          <div key={group.section} className="sidebar-group">
            <div className="sidebar-section">{group.section}</div>
            {group.items.map(([to, label, Icon]) => (
              <NavLink key={to} to={to} end={to === '/admin'} className="nav-link">
                <span className="d-flex align-items-center gap-2 min-w-0">
                  <Icon size={16} className="flex-shrink-0 opacity-75" />
                  <span className="text-truncate">{label}</span>
                </span>
                {to === '/admin/notifications' && unreadCount > 0 && (
                  <span className="badge rounded-pill bg-danger flex-shrink-0" style={{ fontSize: 10 }}>{unreadCount}</span>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="pt-3 border-top border-secondary-subtle mt-2 flex-shrink-0">
        <Link to="/admin/profile" className="d-flex align-items-center gap-2 text-decoration-none text-light opacity-75 px-2 py-1 mb-2 small text-truncate">
          <ShieldCheck size={15} className="flex-shrink-0" />
          <span className="text-truncate">{user?.name}</span>
        </Link>
        <button type="button" className="btn btn-outline-light btn-sm w-100 d-flex align-items-center justify-content-center gap-2" onClick={handleLogout}>
          <LogOut size={15} />
          <span>Logout</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="d-flex">
      <aside className="sidebar d-none d-lg-flex p-3 position-sticky top-0 no-print">
        {sidebarBody(false)}
      </aside>

      {mobileOpen && (
        <>
          <div className="sidebar-backdrop d-lg-none no-print" onClick={() => setMobileOpen(false)} />
          <aside className="sidebar sidebar-mobile open d-flex d-lg-none p-3 no-print">
            {sidebarBody(true)}
          </aside>
        </>
      )}

      <div className="flex-grow-1 min-vh-100" style={{ minWidth: 0 }}>
        <header className="bg-body border-bottom px-3 px-md-4 py-3 d-flex flex-wrap gap-2 align-items-center no-print">
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm d-lg-none d-inline-flex align-items-center justify-content-center"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={18} />
          </button>
          <h1 className="h5 mb-0 me-auto">{title}</h1>
          <span className="text-secondary small d-none d-md-inline">
            {new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
          </span>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
            onClick={() => setDark((d) => !d)}
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {dark ? <Sun size={15} /> : <Moon size={15} />}
            <span>{dark ? 'Light' : 'Dark'}</span>
          </button>
          <Link
            to="/admin/profile"
            className="rounded-circle text-white text-decoration-none d-flex align-items-center justify-content-center"
            style={{ width: 32, height: 32, background: '#0F766E', fontSize: 13 }}
            title={user?.email}
          >
            {initials || 'AD'}
          </Link>
        </header>

        <main className="p-3 p-md-4">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
