import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { BarChart, DonutChart } from '../../components/Charts.jsx';

const CARD_COLORS = ['#0F766E', '#14B8A6', '#0284C7', '#B7791F', '#3E7C59', '#7C3AED'];
const ACTIVITY_TONE = {
  student: '#0F766E',
  assignment: '#B7791F',
  submission: '#0284C7',
  feedback: '#3E7C59',
  subject: '#64748B',
};

export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadDashboard() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/admin/dashboard');
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load admin dashboard.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="row g-3">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="col-6 col-lg-3"><div className="skeleton" /></div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="alert alert-danger d-flex align-items-center justify-content-between">
        <span>{error}</span>
        <button className="btn btn-outline-danger btn-sm" onClick={loadDashboard}>Retry</button>
      </div>
    );
  }

  const { stats, submissionStats, attendanceStats, recentRegistrations, recentActivities } = data;

  const cards = [
    { label: 'Total Students', value: stats.totalStudents, sub: `${stats.activeStudents} active · ${stats.inactiveStudents} inactive`, to: '/admin/students' },
    { label: 'Subjects', value: stats.totalSubjects, sub: 'active courses', to: '/admin/subjects' },
    { label: 'Assignments', value: stats.totalAssignments, sub: `${submissionStats.total} submissions`, to: '/admin/assignments' },
    { label: 'Quizzes', value: stats.totalQuizzes, sub: `${stats.totalQuizAttempts} attempts · ${stats.avgQuizScore}% avg`, to: '/admin/quizzes' },
    { label: 'Attendance Rate', value: `${attendanceStats.rate}%`, sub: `${attendanceStats.present} present / ${attendanceStats.total}`, to: '/admin/attendance' },
    { label: 'Pending Feedback', value: stats.pendingFeedback, sub: 'awaiting review', to: '/admin/feedback' },
  ];

  const submissionChart = [
    { label: 'Submitted', value: submissionStats.submitted, color: '#0284C7' },
    { label: 'Reviewed', value: submissionStats.reviewed, color: '#198754' },
    { label: 'Late', value: submissionStats.late, color: '#DC2626' },
  ];

  const attendanceChart = [
    { label: 'Present', value: attendanceStats.present, color: '#0F766E' },
    { label: 'Absent', value: attendanceStats.absent, color: '#DC2626' },
    { label: 'Leave', value: attendanceStats.leave, color: '#D97706' },
  ];

  return (
    <div>
      <div className="hero p-4 mb-3">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div>
            <small className="text-uppercase opacity-75" style={{ letterSpacing: '.06em' }}>Admin Overview</small>
            <h2 className="h4 mb-1">StudyDesk Control Center</h2>
            <p className="mb-0 opacity-75 small">
              {stats.activeStudents} active students, {stats.suspendedStudents} suspended · Avg quiz score {stats.avgQuizScore}% · Attendance {attendanceStats.rate}%
            </p>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <Link to="/admin/create-account" className="btn btn-primary btn-sm">+ Create Account</Link>
            <Link to="/admin/quizzes" className="btn btn-outline-light btn-sm">Manage Quizzes</Link>
            <Link to="/admin/reports" className="btn btn-outline-light btn-sm">Performance Reports</Link>
          </div>
        </div>
      </div>

      <div className="row g-3 mb-3">
        {cards.map((c, idx) => (
          <div key={c.label} className="col-6 col-md-4 col-xl-2">
            <Link to={c.to} className="text-decoration-none text-reset">
              <div className="card card-body h-100" style={{ borderTop: `3px solid ${CARD_COLORS[idx % CARD_COLORS.length]}` }}>
                <div className="text-secondary small">{c.label}</div>
                <div className="fs-3 fw-semibold">{c.value}</div>
                <div className="small text-secondary text-truncate">{c.sub}</div>
              </div>
            </Link>
          </div>
        ))}
      </div>

      <div className="row g-3 mb-3">
        <div className="col-md-4">
          <div className="card card-body h-100">
            <h2 className="h6 mb-2">Assignment Submissions</h2>
            <BarChart data={submissionChart} height={150} />
          </div>
        </div>
        <div className="col-md-4">
          <div className="card card-body h-100">
            <h2 className="h6 mb-2">Attendance Breakdown</h2>
            <BarChart data={attendanceChart} height={150} />
          </div>
        </div>
        <div className="col-md-4">
          <div className="card card-body h-100 d-flex flex-row align-items-center justify-content-around">
            <DonutChart percentage={stats.avgQuizScore} label="Avg Quiz Score" size={94} color="#0F766E" />
            <DonutChart percentage={attendanceStats.rate} label="Attendance Rate" size={94} color="#14B8A6" />
          </div>
        </div>
      </div>

      <div className="row g-3">
        <div className="col-lg-7">
          <div className="card card-body h-100">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h2 className="h6 mb-0">Recent Platform Activities</h2>
              <button className="btn btn-outline-secondary btn-sm" onClick={loadDashboard}>Refresh</button>
            </div>
            {recentActivities.length === 0 ? (
              <p className="text-secondary small mb-0">No recent database activity recorded yet.</p>
            ) : (
              <div>
                {recentActivities.map((act) => (
                  <div key={act.id} className="tl-row border-top py-2 d-flex justify-content-between align-items-start gap-2">
                    <div>
                      <div className="small fw-medium">
                        <span className="dot" style={{ background: ACTIVITY_TONE[act.type] || '#0F766E' }} />
                        {act.title}
                      </div>
                      <div className="small text-secondary" style={{ paddingLeft: 16 }}>{act.detail}</div>
                    </div>
                    <span className="small text-secondary text-nowrap">
                      {new Date(act.timestamp).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="col-lg-5">
          <div className="card card-body h-100">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h2 className="h6 mb-0">Recent Registrations</h2>
              <Link to="/admin/students" className="small text-decoration-none">All students →</Link>
            </div>
            {recentRegistrations.length === 0 ? (
              <p className="text-secondary small mb-0">No students registered yet.</p>
            ) : (
              recentRegistrations.map((s) => (
                <div key={s._id} className="border-top py-2 d-flex justify-content-between align-items-center small">
                  <div>
                    <div className="fw-medium">{s.name}</div>
                    <div className="text-secondary">{s.email}</div>
                  </div>
                  <span className={`badge bg-${s.isActive ? 'success' : 'secondary'}-subtle text-${s.isActive ? 'success' : 'secondary'}-emphasis text-capitalize`}>
                    {s.status || (s.isActive ? 'active' : 'inactive')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
