import { useEffect, useMemo, useState } from 'react';
import api from '../../services/api';
import { useFeedback } from '../../components/Feedback.jsx';
import { downloadCsv, downloadPdfReport } from '../../utils/exportReport.js';

export default function AdminReports() {
  const { toast } = useFeedback();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    api.get('/admin/reports/performance')
      .then((res) => setRows(res.data.students || []))
      .catch(() => toast('Could not load performance reports.', 'danger'))
      .finally(() => setLoading(false));
  }, [toast]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => `${r.student.name} ${r.student.email} ${r.student.department || ''}`.toLowerCase().includes(q));
  }, [rows, search]);

  function exportCsv() {
    downloadCsv(
      'studydesk-student-performance.csv',
      ['Name', 'Email', 'Department', 'Assignments Submitted', 'Avg Assignment Marks', 'Quiz Attempts', 'Avg Quiz %', 'Attendance %', 'Tasks Completed', 'Study Hours'],
      filtered.map((r) => [
        r.student.name,
        r.student.email,
        r.student.department || '',
        `${r.assignmentsSubmitted}/${r.assignmentsTotal}`,
        r.avgAssignmentMarks ?? 'N/A',
        r.quizAttempts,
        r.avgQuizPct !== null ? `${r.avgQuizPct}%` : 'N/A',
        r.attendancePct !== null ? `${r.attendancePct}%` : 'N/A',
        `${r.tasksCompleted}/${r.tasksTotal}`,
        r.studyHours,
      ])
    );
  }

  function exportPdf() {
    downloadPdfReport({
      filename: 'studydesk-admin-performance-summary.pdf',
      title: 'StudyDesk Student Performance Summary',
      subtitle: `Total Students in Report: ${filtered.length}`,
      sections: [
        {
          heading: 'Student Metrics',
          lines: filtered.map((r, idx) => `${idx + 1}. ${r.student.name} (${r.student.email}) | Quizzes: ${r.avgQuizPct !== null ? `${r.avgQuizPct}%` : 'N/A'} | Attendance: ${r.attendancePct !== null ? `${r.attendancePct}%` : 'N/A'} | Submissions: ${r.assignmentsSubmitted}/${r.assignmentsTotal} | Study: ${r.studyHours}h`),
        },
      ],
    });
  }

  if (loading) return <div className="skeleton" />;

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 mb-3 align-items-center no-print">
        <input
          type="search"
          className="form-control form-control-sm"
          style={{ maxWidth: 260 }}
          placeholder="Search student or department..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="ms-auto d-flex gap-2">
          <button className="btn btn-outline-secondary btn-sm" onClick={exportCsv}>Export CSV</button>
          <button className="btn btn-outline-secondary btn-sm" onClick={() => window.print()}>Print</button>
          <button className="btn btn-primary btn-sm" onClick={exportPdf}>Export PDF</button>
        </div>
      </div>

      <div className="card">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead>
              <tr className="small text-secondary">
                <th>Student</th>
                <th>Submissions</th>
                <th>Avg Marks</th>
                <th>Quiz Avg</th>
                <th>Attendance</th>
                <th>Tasks</th>
                <th>Study Hours</th>
                <th className="text-end no-print">Details</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={8} className="text-center text-secondary small py-4">No students match this search.</td></tr>
              ) : filtered.map((r) => (
                <tr key={r.student._id}>
                  <td>
                    <div className="fw-medium small">{r.student.name}</div>
                    <div className="small text-secondary">{r.student.email}</div>
                  </td>
                  <td className="small">{r.assignmentsSubmitted} / {r.assignmentsTotal}</td>
                  <td className="small">{r.avgAssignmentMarks !== null ? r.avgAssignmentMarks : '—'}</td>
                  <td className="small">{r.avgQuizPct !== null ? `${r.avgQuizPct}% (${r.quizAttempts})` : '—'}</td>
                  <td>
                    {r.attendancePct !== null ? (
                      <span className={`badge bg-${r.attendancePct >= 75 ? 'success' : 'danger'}-subtle text-${r.attendancePct >= 75 ? 'success' : 'danger'}-emphasis`}>
                        {r.attendancePct}%
                      </span>
                    ) : '—'}
                  </td>
                  <td className="small">{r.tasksCompleted} / {r.tasksTotal}</td>
                  <td className="small">{r.studyHours}h</td>
                  <td className="text-end no-print">
                    <button className="btn btn-outline-secondary btn-sm" onClick={() => setSelected(r)}>Summary</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div className="modal-back" onClick={() => setSelected(null)}>
          <div className="card card-body" style={{ maxWidth: 480, width: '100%' }} onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-start mb-3">
              <div>
                <h2 className="h5 mb-0">{selected.student.name}</h2>
                <div className="small text-secondary">{selected.student.email}</div>
              </div>
              <button type="button" className="btn-close btn-sm" onClick={() => setSelected(null)} />
            </div>
            <div className="row g-2 mb-3 text-center">
              <div className="col-6"><div className="border rounded p-2"><div className="fw-semibold">{selected.avgQuizPct !== null ? `${selected.avgQuizPct}%` : 'N/A'}</div><div className="small text-secondary">Quiz Average</div></div></div>
              <div className="col-6"><div className="border rounded p-2"><div className="fw-semibold">{selected.attendancePct !== null ? `${selected.attendancePct}%` : 'N/A'}</div><div className="small text-secondary">Attendance</div></div></div>
              <div className="col-6"><div className="border rounded p-2"><div className="fw-semibold">{selected.assignmentsSubmitted}/{selected.assignmentsTotal}</div><div className="small text-secondary">Submissions</div></div></div>
              <div className="col-6"><div className="border rounded p-2"><div className="fw-semibold">{selected.studyHours}h</div><div className="small text-secondary">Study Hours</div></div></div>
            </div>
            <div className="d-flex justify-content-end gap-2">
              <button
                className="btn btn-outline-primary btn-sm"
                onClick={() => downloadPdfReport({
                  filename: `${selected.student.name.replace(/\s+/g, '_').toLowerCase()}_report.pdf`,
                  title: `Performance Summary: ${selected.student.name}`,
                  subtitle: selected.student.email,
                  sections: [{
                    heading: 'Metrics',
                    lines: [
                      `Assignments Submitted: ${selected.assignmentsSubmitted}/${selected.assignmentsTotal}`,
                      `Average Assignment Marks: ${selected.avgAssignmentMarks ?? 'N/A'}`,
                      `Quiz Attempts: ${selected.quizAttempts} | Average Score: ${selected.avgQuizPct ?? 'N/A'}%`,
                      `Attendance: ${selected.attendancePct ?? 'N/A'}% (${selected.attendanceTotal} classes)`,
                      `Tasks Completed: ${selected.tasksCompleted}/${selected.tasksTotal}`,
                      `Study Hours Logged: ${selected.studyHours}h`,
                    ],
                  }],
                })}
              >
                Download PDF
              </button>
              <button className="btn btn-primary btn-sm" onClick={() => setSelected(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
