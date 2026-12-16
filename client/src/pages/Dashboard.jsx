import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import Hero3D from '../components/Hero3D.jsx';
import { Badge } from '../components/ResourcePage.jsx';
import { BarChart, DonutChart } from '../components/Charts.jsx';
import { useFeedback } from '../components/Feedback.jsx';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext.jsx';
import { useStagger } from '../hooks/useGsap';
import api from '../services/api';

const COL = ['#0F766E', '#14B8A6', '#B7791F', '#3E7C59', '#0284C7'];
const PRI = { High: '#B4443F', Medium: '#B7791F', Low: '#3E7C59' };

const daysLeft = (d) => {
  const n = Math.round((new Date(d.slice(0, 10)) - new Date(new Date().toISOString().slice(0, 10))) / 864e5);
  return n < 0 ? 'Overdue' : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `in ${n} days`;
};

function Count({ to }) {
  const r = useRef();
  useEffect(() => {
    const o = { v: 0 };
    const t = gsap.to(o, {
      v: to,
      duration: 0.7,
      ease: 'power2.out',
      onUpdate: () => { if (r.current) r.current.textContent = Math.round(o.v); },
    });
    return () => t.kill();
  }, [to]);
  return <span ref={r}>0</span>;
}

export default function Dashboard() {
  const { state, save } = useApp();
  const { user } = useAuth();
  const { toast } = useFeedback();
  const { subjects, assignments, tasks, notes, announcements } = state;
  const root = useRef();

  const [title, setTitle] = useState('');
  const [extra, setExtra] = useState({
    studyHours: 0,
    todayMinutes: 0,
    upcomingExams: [],
    todaySchedule: [],
    dailyStudy: [],
    currentStreak: 0,
  });

  useEffect(() => {
    let active = true;
    const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
    Promise.all([
      api.get('/analytics/student').catch(() => null),
      api.get('/exams').catch(() => null),
      api.get('/timetable').catch(() => null),
    ]).then(([anRes, exRes, ttRes]) => {
      if (!active) return;
      const an = anRes?.data;
      const exams = exRes?.data?.exams || [];
      const tt = ttRes?.data || [];
      const todayIso = new Date().toISOString().slice(0, 10);
      setExtra({
        studyHours: an?.overview?.totalStudyHours || 0,
        todayMinutes: an?.dailyStudy?.[an.dailyStudy.length - 1]?.minutes || 0,
        upcomingExams: exams.filter((e) => (e.examDate || '').slice(0, 10) >= todayIso).slice(0, 4),
        todaySchedule: tt.filter((item) => item.dayOfWeek === todayName),
        dailyStudy: an?.dailyStudy || [],
        currentStreak: an?.overview?.currentStreak || 0,
      });
    });
    return () => { active = false; };
  }, []);

  const s = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const openAssignments = assignments.filter((a) => a.status !== 'Completed');
    const doneAssignments = assignments.length - openAssignments.length;
    const completedTasks = tasks.filter((t) => t.completed);
    const pendingTasks = tasks.filter((t) => !t.completed);
    const completedToday = completedTasks.filter((t) => (t.completedAt || t.updatedAt || '').slice(0, 10) === today).length;

    const recent = [
      ...assignments.map((a) => ({ ...a, kind: 'Assignment' })),
      ...tasks.map((t) => ({ ...t, kind: 'Task' })),
      ...notes.map((n) => ({ ...n, kind: 'Note' })),
    ]
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
      .slice(0, 6);

    const deadlines = [...openAssignments].sort((a, b) => (a.dueDate || '9').localeCompare(b.dueDate || '9')).slice(0, 5);
    const taskPct = tasks.length ? Math.round((completedTasks.length / tasks.length) * 100) : 0;
    const assignmentPct = assignments.length ? Math.round((doneAssignments / assignments.length) * 100) : 0;

    return {
      pendingTasksCount: pendingTasks.length,
      completedTasksCount: completedTasks.length,
      upcomingAssignmentsCount: openAssignments.length,
      overdueCount: openAssignments.filter((a) => a.dueDate && a.dueDate.slice(0, 10) < today).length,
      todo: pendingTasks.slice(0, 5),
      deadlines,
      recent,
      taskPct,
      assignmentPct,
      completedToday,
    };
  }, [assignments, tasks, notes]);

  useStagger(root, [state.loading]);
  if (state.loading) return <div className="skeleton" />;

  const quickAddTask = async (e) => {
    e.preventDefault();
    if (!title.trim()) return toast('Enter a task title first.', 'danger');
    try {
      await save('tasks', { title: title.trim(), priority: 'Medium', completed: false });
      setTitle('');
      toast('Task added.');
    } catch {
      toast('Could not add task.', 'danger');
    }
  };

  const dailyGoal = user?.dailyGoalTasks || 3;
  const goalPct = Math.min(Math.round((s.completedToday / dailyGoal) * 100), 100);
  const hr = new Date().getHours();
  const greet = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';

  const statCards = [
    ['Pending Tasks', s.pendingTasksCount, `${s.completedTasksCount} completed`, '/tasks'],
    ['Completed Tasks', s.completedTasksCount, `${s.taskPct}% completion rate`, '/tasks'],
    ['Assignments', s.upcomingAssignmentsCount, s.overdueCount ? `${s.overdueCount} overdue` : `${s.assignmentPct}% done`, '/assignments'],
    ['Upcoming Exams', extra.upcomingExams.length, extra.upcomingExams[0] ? `Next: ${extra.upcomingExams[0].examDate.slice(0, 10)}` : 'No exams soon', '/exams'],
    ['Study Hours', extra.studyHours, `${extra.todayMinutes}m today · ${extra.currentStreak}d streak`, '/focus'],
  ];

  const shortcuts = [
    ['+ New Task', '/tasks'],
    ['Focus Timer', '/focus'],
    ['Study Calendar', '/calendar'],
    ['Take a Quiz', '/quizzes'],
    ['Study Materials', '/materials'],
    ['View Analytics', '/analytics'],
  ];

  return (
    <div ref={root}>
      <div className="hero row g-0 mb-3" data-anim>
        <div className="col-md-7 p-4 d-flex flex-column justify-content-center">
          <small className="text-uppercase opacity-75 mb-1" style={{ letterSpacing: '.06em' }}>
            {greet}, {user?.name || 'Student'}
          </small>
          <h2 className="h4">
            {s.overdueCount ? `${s.overdueCount} assignment${s.overdueCount > 1 ? 's are' : ' is'} overdue` : 'Ready for a productive study day'}
          </h2>
          <p className="mb-3 opacity-75 small">
            {s.pendingTasksCount} pending tasks · {s.upcomingAssignmentsCount} open assignments · {extra.upcomingExams.length} upcoming exams · {extra.studyHours}h total study time
          </p>
          <div className="d-flex flex-wrap gap-2">
            {shortcuts.slice(0, 4).map(([label, to], idx) => (
              <Link key={to} to={to} className={`btn btn-sm ${idx === 0 ? 'btn-primary' : 'btn-outline-light'}`}>
                {label}
              </Link>
            ))}
          </div>
        </div>
        <div className="col-md-5"><Hero3D /></div>
      </div>

      {/* 5 Overview Stat Cards */}
      <div className="row g-3 mb-3">
        {statCards.map(([label, val, sub, to], idx) => (
          <div key={label} data-anim className="col-6 col-md-4 col-xl">
            <Link to={to} className="text-decoration-none text-reset">
              <div className="card card-body h-100" style={{ borderTop: `3px solid ${COL[idx % COL.length]}` }}>
                <div className="text-secondary small">{label}</div>
                <div className="fs-3 fw-semibold">
                  {typeof val === 'number' && Number.isInteger(val) ? <Count to={val} /> : val}
                </div>
                <div className="small text-secondary text-truncate">{sub}</div>
              </div>
            </Link>
          </div>
        ))}
      </div>

      {/* Quick Shortcuts Strip */}
      <div className="card card-body mb-3 py-2" data-anim>
        <div className="d-flex flex-wrap align-items-center gap-2">
          <span className="small fw-medium text-secondary me-1">Quick access:</span>
          {shortcuts.map(([label, to]) => (
            <Link key={to} to={to} className="btn btn-outline-secondary btn-sm">{label}</Link>
          ))}
          <Link to="/subjects" className="btn btn-outline-secondary btn-sm">Subjects ({subjects.length})</Link>
          <Link to="/notes" className="btn btn-outline-secondary btn-sm">Notes ({notes.length})</Link>
        </div>
      </div>

      <div className="row g-3">
        {/* Left Column */}
        <div className="col-lg-7">
          <div className="card card-body mb-3" data-anim>
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h2 className="h6 mb-0">7-Day Study Activity (Minutes)</h2>
              <Link to="/analytics" className="small text-decoration-none">Full analytics →</Link>
            </div>
            <BarChart
              data={extra.dailyStudy.map((d) => ({ label: d.label, value: d.minutes }))}
              unit="m"
              height={150}
            />
          </div>

          <div className="card card-body mb-3" data-anim>
            <div className="d-flex justify-content-between mb-1">
              <h2 className="h6 mb-0">Upcoming Assignments</h2>
              <Link to="/assignments" className="small text-decoration-none">View all →</Link>
            </div>
            {s.deadlines.length === 0 ? (
              <p className="text-secondary small mb-0">No pending assignments.</p>
            ) : (
              s.deadlines.map((a) => {
                const label = daysLeft(a.dueDate);
                return (
                  <div key={a._id} className="d-flex justify-content-between align-items-center border-top py-2 gap-2">
                    <div className="min-w-0">
                      <span className="dot" style={{ background: PRI[a.priority] }} />
                      <span className="fw-medium small">{a.title}</span>
                      <small className="d-block text-secondary" style={{ paddingLeft: 16 }}>
                        {a.subject?.name || 'General'} · Due {a.dueDate?.slice(0, 10)}
                      </small>
                    </div>
                    <div className="d-flex align-items-center gap-1 text-nowrap">
                      <span className={`pill ${label === 'Overdue' ? 'bg-danger-subtle text-danger-emphasis' : ''}`}>{label}</span>
                      <Badge v={a.priority} />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="card card-body mb-3" data-anim>
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h2 className="h6 mb-0">Today&rsquo;s Schedule</h2>
              <Link to="/timetable" className="small text-decoration-none">Full timetable →</Link>
            </div>
            {extra.todaySchedule.length === 0 ? (
              <p className="text-secondary small mb-0">No classes or study blocks scheduled for today. <Link to="/timetable">Manage schedule</Link></p>
            ) : (
              extra.todaySchedule.map((item) => (
                <div key={item._id} className="d-flex justify-content-between align-items-center border-top py-2 small">
                  <div>
                    <span className="fw-medium">{item.subject?.name || item.title}</span>
                    <span className="text-secondary ms-2">{item.teacher || item.entryType}</span>
                  </div>
                  <div className="text-nowrap">
                    <span className="pill me-1">{item.startTime} – {item.endTime}</span>
                    {item.classroom && <span className="text-secondary">{item.classroom}</span>}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="card card-body" data-anim>
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h2 className="h6 mb-0">Quick Tasks</h2>
              <Link to="/tasks" className="small text-decoration-none">Task Manager →</Link>
            </div>
            <form className="d-flex gap-2 mb-2" onSubmit={quickAddTask}>
              <input className="form-control form-control-sm" placeholder="Add a quick task" value={title} onChange={(e) => setTitle(e.target.value)} />
              <button className="btn btn-primary btn-sm">Add</button>
            </form>
            {s.todo.length === 0 && <p className="text-secondary small mb-0">All caught up.</p>}
            {s.todo.map((t) => (
              <label key={t._id} className="border-top py-2 d-flex gap-2 small align-items-center">
                <input
                  type="checkbox"
                  className="form-check-input mt-0"
                  onChange={() => save('tasks', { ...t, subject: t.subject?._id || t.subject, completed: true }).then(() => toast('Task completed.'))}
                />
                <span className="flex-grow-1">{t.title}</span>
                {t.priority && <Badge v={t.priority} />}
              </label>
            ))}
          </div>
        </div>

        {/* Right Column */}
        <div className="col-lg-5">
          <div className="card card-body mb-3" data-anim>
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h2 className="h6 mb-0">Study Goal Progress</h2>
              <Link to="/achievements" className="small text-decoration-none">Goals &amp; Badges →</Link>
            </div>
            <div className="d-flex align-items-center gap-3 mb-2">
              <DonutChart percentage={goalPct} size={78} color="#14B8A6" />
              <div className="small text-secondary">
                <div><strong>Today&rsquo;s Tasks:</strong> {s.completedToday} / {dailyGoal} completed</div>
                <div><strong>Overall Tasks:</strong> {s.completedTasksCount} / {tasks.length} done</div>
                <div><strong>Streak:</strong> {extra.currentStreak} day(s)</div>
              </div>
            </div>
            <div className="progress" style={{ height: 7 }}>
              <div className="progress-bar" style={{ width: `${goalPct}%`, background: '#14B8A6' }} />
            </div>
          </div>

          <div className="card card-body mb-3" data-anim>
            <div className="d-flex justify-content-between align-items-center mb-1">
              <h2 className="h6 mb-0">Upcoming Examinations</h2>
              <Link to="/exams" className="small text-decoration-none">Exam Prep →</Link>
            </div>
            {extra.upcomingExams.length === 0 ? (
              <p className="text-secondary small mb-0">No upcoming exams scheduled.</p>
            ) : (
              extra.upcomingExams.map((ex) => (
                <div key={ex._id} className="border-top py-2 d-flex justify-content-between align-items-center small">
                  <div>
                    <div className="fw-medium">{ex.title}</div>
                    <div className="text-secondary">{ex.subject?.name} · {ex.room || 'TBA'}</div>
                  </div>
                  <span className="pill">{ex.examDate?.slice(0, 10)}</span>
                </div>
              ))
            )}
          </div>

          <div className="card card-body mb-3" data-anim>
            <div className="d-flex justify-content-between align-items-center mb-1">
              <h2 className="h6 mb-0">Announcements</h2>
              <Link to="/notifications" className="small text-decoration-none">Notifications →</Link>
            </div>
            {(!announcements || announcements.length === 0) ? (
              <p className="text-secondary small mb-0">No announcements right now.</p>
            ) : (
              announcements.slice(0, 3).map((an) => (
                <div key={an._id} className="border-top py-2">
                  <div className="d-flex justify-content-between align-items-center gap-2">
                    <span className="small fw-medium">{an.title}</span>
                    {an.priority !== 'Normal' && (
                      <span className={`badge bg-${an.priority === 'Urgent' ? 'danger' : 'warning'}-subtle text-${an.priority === 'Urgent' ? 'danger' : 'warning'}-emphasis`}>
                        {an.priority}
                      </span>
                    )}
                  </div>
                  <div className="small text-secondary">{an.message}</div>
                </div>
              ))
            )}
          </div>

          <div className="card card-body" data-anim>
            <h2 className="h6">Recent Activities</h2>
            {s.recent.length === 0 ? (
              <p className="text-secondary small mb-0">Activity will appear here as you work.</p>
            ) : (
              s.recent.map((r) => (
                <div key={`${r.kind}-${r._id}`} className="tl-row small">
                  {r.kind}: {r.title} <span className="text-secondary">— {new Date(r.updatedAt).toLocaleDateString('en-IN')}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
