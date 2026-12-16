import { useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext.jsx';
import { useFeedback } from '../components/Feedback.jsx';
import { BarChart, DonutChart, LineChart } from '../components/Charts.jsx';
import { downloadCsv, downloadPdfReport } from '../utils/exportReport.js';

export default function AnalyticsPage() {
  const { user } = useAuth();
  const { toast } = useFeedback();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/analytics/student')
      .then((res) => setData(res.data))
      .catch(() => toast('Could not load analytics.', 'danger'))
      .finally(() => setLoading(false));
  }, [toast]);

  if (loading) return <div className="skeleton" />;
  if (!data) return <p className="text-secondary">No analytics data available.</p>;

  const { overview, dailyStudy, quizTrend, subjectPerformance } = data;
  const taskPct = overview.totalTasksCount ? Math.round((overview.completedTasksCount / overview.totalTasksCount) * 100) : 0;
  const submissionPct = overview.assignmentsTotal ? Math.round((overview.submissionsCount / overview.assignmentsTotal) * 100) : 0;

  function exportPdf() {
    downloadPdfReport({
      filename: 'studydesk-progress-report.pdf',
      title: 'StudyDesk Student Progress Report',
      subtitle: `Student: ${user?.name || ''} (${user?.email || ''})`,
      sections: [
        {
          heading: 'Summary Metrics',
          lines: [
            `Total Study Hours: ${overview.totalStudyHours}h (${overview.focusSessionCount} focus sessions)`,
            `Tasks Completed: ${overview.completedTasksCount}/${overview.totalTasksCount} (${taskPct}%)`,
            `Assignments Submitted: ${overview.submissionsCount}/${overview.assignmentsTotal} (${submissionPct}%)`,
            `Average Quiz Score: ${overview.avgQuizPct}% (${overview.quizAttemptsCount} attempts)`,
            `Overall Attendance: ${overview.attendancePct}%`,
            `Study Streak: ${overview.currentStreak} day(s) current | ${overview.longestStreak} day(s) longest`,
          ],
        },
        {
          heading: 'Subject-Wise Performance',
          lines: subjectPerformance.map((s) => `${s.name} (${s.code}): Submissions ${s.submittedCount}/${s.assignmentCount} | Quiz Avg ${s.quizAvg !== null ? `${s.quizAvg}%` : 'N/A'} | Attendance ${s.attendancePct !== null ? `${s.attendancePct}%` : 'N/A'}`),
        },
      ],
    });
  }

  function exportCsv() {
    downloadCsv(
      'studydesk-subject-performance.csv',
      ['Subject', 'Code', 'Assignments Submitted', 'Total Assignments', 'Avg Quiz %', 'Attendance %'],
      subjectPerformance.map((s) => [
        s.name,
        s.code,
        s.submittedCount,
        s.assignmentCount,
        s.quizAvg ?? 'N/A',
        s.attendancePct ?? 'N/A',
      ])
    );
  }

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3 no-print">
        <div className="small text-secondary">Real-time academic &amp; study performance summary</div>
        <div className="d-flex gap-2">
          <button className="btn btn-outline-secondary btn-sm" onClick={exportCsv}>Export CSV</button>
          <button className="btn btn-outline-secondary btn-sm" onClick={() => window.print()}>Print Report</button>
          <button className="btn btn-primary btn-sm" onClick={exportPdf}>Export PDF Report</button>
        </div>
      </div>

      <div className="row g-3 mb-3">
        {[
          ['Total Study Hours', `${overview.totalStudyHours}h`, `${overview.focusSessionCount} focus sessions`],
          ['Tasks Completed', `${overview.completedTasksCount}/${overview.totalTasksCount}`, `${taskPct}% completion`],
          ['Quiz Average', `${overview.avgQuizPct}%`, `${overview.quizAttemptsCount} quiz attempt(s)`],
          ['Study Streak', `${overview.currentStreak}d`, `Best: ${overview.longestStreak} day(s)`],
        ].map(([label, val, sub]) => (
          <div key={label} className="col-6 col-lg-3">
            <div className="card card-body h-100">
              <div className="small text-secondary">{label}</div>
              <div className="fs-3 fw-semibold">{val}</div>
              <div className="small text-secondary">{sub}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="row g-3 mb-3">
        <div className="col-lg-6">
          <div className="card card-body h-100">
            <h2 className="h6 mb-2">Daily Study Activity (Last 7 Days)</h2>
            <BarChart data={dailyStudy.map((d) => ({ label: d.label, value: d.minutes }))} unit="m" height={170} />
          </div>
        </div>
        <div className="col-lg-6">
          <div className="card card-body h-100">
            <h2 className="h6 mb-2">Quiz Score Trend</h2>
            <LineChart data={quizTrend.map((q) => ({ label: q.title, value: q.percentage }))} unit="%" height={170} />
          </div>
        </div>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-md-4">
          <div className="card card-body text-center h-100 justify-content-center">
            <DonutChart percentage={taskPct} label="Task Completion" size={100} color="#0F766E" />
          </div>
        </div>
        <div className="col-md-4">
          <div className="card card-body text-center h-100 justify-content-center">
            <DonutChart percentage={submissionPct} label="Assignment Submissions" size={100} color="#14B8A6" />
          </div>
        </div>
        <div className="col-md-4">
          <div className="card card-body text-center h-100 justify-content-center">
            <DonutChart percentage={overview.attendancePct} label="Overall Attendance" size={100} color="#0284C7" />
          </div>
        </div>
      </div>

      <div className="card card-body">
        <h2 className="h6 mb-3">Subject-Wise Performance</h2>
        {subjectPerformance.length === 0 ? (
          <p className="small text-secondary mb-0">No subjects enrolled yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr className="small text-secondary">
                  <th>Subject</th>
                  <th>Submissions</th>
                  <th>Avg Quiz Score</th>
                  <th>Attendance</th>
                </tr>
              </thead>
              <tbody>
                {subjectPerformance.map((s) => (
                  <tr key={s.subjectId}>
                    <td>
                      <span className="fw-medium">{s.name}</span> <span className="pill ms-1">{s.code}</span>
                    </td>
                    <td className="small">{s.submittedCount} / {s.assignmentCount}</td>
                    <td className="small">{s.quizAvg !== null ? `${s.quizAvg}%` : '—'}</td>
                    <td className="small">{s.attendancePct !== null ? `${s.attendancePct}%` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
