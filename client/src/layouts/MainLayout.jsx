import { useEffect, useLayoutEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import gsap from 'gsap';
import {
  BarChart3,
  Bell,
  Bookmark,
  BookOpen,
  Calendar,
  CheckSquare,
  ClipboardList,
  Clock,
  FileQuestion,
  FolderOpen,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Settings,
  StickyNote,
  Sun,
  Timer,
  Trophy,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { usePressFx } from '../hooks/useGsap';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../services/api';

const NAV_GROUPS = [
  {
    section: 'Workspace',
    items: [
      ['/', 'Overview', LayoutDashboard],
      ['/tasks', 'My Tasks', CheckSquare],
      ['/calendar', 'Study Calendar', Calendar],
      ['/focus', 'Focus Timer', Timer],
      ['/notes', 'My Notes', StickyNote],
      ['/materials', 'Study Materials', FolderOpen],
    ],
  },
  {
    section: 'Academics',
    items: [
      ['/subjects', 'Subjects', BookOpen],
      ['/quizzes', 'My Quizzes', FileQuestion],
      ['/assignments', 'Assignments', ClipboardList],
      ['/attendance', 'Attendance', UserCheck],
      ['/timetable', 'Timetable', Clock],
      ['/exams', 'Exams', GraduationCap],
    ],
  },
  {
    section: 'Insights & Tools',
    items: [
      ['/analytics', 'Analytics', BarChart3],
      ['/achievements', 'Achievements', Trophy],
      ['/bookmarks', 'Bookmarks', Bookmark],
      ['/notifications', 'Notifications', Bell],
      ['/feedback', 'Feedback', MessageSquare],
    ],
  },
  {
    section: 'Account',
    items: [
      ['/profile', 'Profile', User],
      ['/settings', 'Settings', Settings],
    ],
  },
];

const ALL_LINKS = NAV_GROUPS.flatMap((g) => g.items);

export default function MainLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [sp, setSp] = useSearchParams();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  usePressFx();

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
    const fetchUnread = () => {
      api.get('/notifications')
        .then((res) => { if (active) setUnreadCount(res.data.unreadCount || 0); })
        .catch(() => {});
    };
    fetchUnread();
    const onRefresh = () => fetchUnread();
    window.addEventListener('sd-notifications-updated', onRefresh);
    return () => {
      active = false;
      window.removeEventListener('sd-notifications-updated', onRefresh);
    };
  }, [pathname]);

  useLayoutEffect(() => {
    gsap.fromTo('main', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out', clearProps: 'all' });
  }, [pathname]);

  const title = (ALL_LINKS.find(([p]) => (p === '/' ? pathname === '/' : pathname.startsWith(p))) || [0, 'StudyDesk'])[1];
  const initials = (user?.name || 'ST').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:5000';
  const avatarSrc = user?.avatarUrl
    ? (user.avatarUrl.startsWith('http') ? user.avatarUrl : `${apiBase}${user.avatarUrl}`)
    : '';

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  const sidebarBody = (isMobile = false) => (
    <>
      <div className="d-flex align-items-center justify-content-between mb-2 px-2 pb-2 border-bottom border-secondary-subtle flex-shrink-0">
        <div className="d-flex align-items-center gap-2 min-w-0">
          <Link to="/" className="text-white text-decoration-none fw-semibold fs-5">StudyDesk</Link>
          <span className="badge" style={{ background: 'rgba(20,184,166,.2)', color: '#5EEAD4', fontSize: 11 }}>Student</span>
        </div>
        {isMobile && (
          <button type="button" className="btn btn-link text-light p-1" aria-label="Close sidebar" onClick={() => setMobileOpen(false)}>
            <X size={18} />
          </button>
        )}
      </div>

      <nav className="sidebar-scroll pe-1" aria-label="Student navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.section} className="sidebar-group">
            <div className="sidebar-section">{group.section}</div>
            {group.items.map(([to, label, Icon]) => (
              <NavLink key={to} to={to} end={to === '/'} className="nav-link">
                <span className="d-flex align-items-center gap-2 min-w-0">
                  <Icon size={16} className="flex-shrink-0 opacity-75" />
                  <span className="text-truncate">{label}</span>
                </span>
                {to === '/notifications' && unreadCount > 0 && (
                  <span className="badge rounded-pill bg-danger flex-shrink-0" style={{ fontSize: 10 }}>{unreadCount}</span>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="pt-3 border-top border-secondary-subtle mt-2 flex-shrink-0">
        <Link to="/profile" className="d-flex align-items-center gap-2 text-decoration-none text-light opacity-75 px-2 py-1 mb-2 small text-truncate">
          <User size={15} className="flex-shrink-0" />
          <span className="text-truncate">{user?.name} · Profile</span>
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
          <input
            className="form-control form-control-sm"
            style={{ maxWidth: 210 }}
            placeholder="Search this page"
            value={sp.get('q') || ''}
            onChange={(e) => setSp((p) => { e.target.value ? p.set('q', e.target.value) : p.delete('q'); return p; })}
          />
          <Link to="/notifications" className="btn btn-outline-secondary btn-sm position-relative d-inline-flex align-items-center justify-content-center" title="Notifications" aria-label="Notifications">
            <Bell size={16} />
            {unreadCount > 0 && (
              <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger" style={{ fontSize: 10 }}>
                {unreadCount}
              </span>
            )}
          </Link>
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
            to="/profile"
            className="rounded-circle text-white text-decoration-none d-flex align-items-center justify-content-center"
            style={{ width: 32, height: 32, background: '#0F766E', fontSize: 13 }}
            title="My Profile"
          >
            {avatarSrc ? <img src={avatarSrc} alt={user?.name} className="avatar-img" /> : (initials || 'ST')}
          </Link>
        </header>
        <main className="p-3 p-md-4"><Outlet /></main>
      </div>
    </div>
  );
}
