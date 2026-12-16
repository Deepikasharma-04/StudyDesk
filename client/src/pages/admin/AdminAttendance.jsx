import { useCallback, useEffect, useState } from 'react';
import api from '../../services/api';
import { useFeedback } from '../../components/Feedback.jsx';
import { downloadCsv } from '../../utils/exportReport.js';

export default function AdminAttendance() {
  const { toast, confirm } = useFeedback();
  const [tab, setTab] = useState('mark'); // mark | history | report
  const [subjects, setSubjects] = useState([]);
  const [students, setStudents] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [bulkRows, setBulkRows] = useState({});
  const [records, setRecords] = useState([]);
  const [report, setReport] = useState({ threshold: 75, report: [], lowAttendance: [] });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const loadBase = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, stRes] = await Promise.all([
        api.get('/admin/subjects'),
        api.get('/admin/users', { params: { role: 'student', status: 'active' } }),
      ]);
      setSubjects(sRes.data);
      setStudents(stRes.data);
      if (sRes.data[0] && !selectedSubject) setSelectedSubject(sRes.data[0]._id);
      const init = {};
      stRes.data.forEach((st) => { init[st._id] = { status: 'Present', remarks: '' }; });
      setBulkRows(init);
    } catch {
      toast('Could not load attendance data.', 'danger');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadBase();
  }, [loadBase]);

  const loadHistory = useCallback(async () => {
    try {
      const res = await api.get('/admin/attendance', { params: { subject: selectedSubject, date: tab === 'history' ? '' : selectedDate } });
      setRecords(res.data);
    } catch {
      toast('Could not load attendance records.', 'danger');
    }
  }, [selectedSubject, selectedDate, tab, toast]);

  const loadReport = useCallback(async () => {
    try {
      const res = await api.get('/admin/attendance/report', { params: { subject: selectedSubject } });
      setReport(res.data);
    } catch {
      toast('Could not generate attendance report.', 'danger');
    }
  }, [selectedSubject, toast]);

  useEffect(() => {
    if (tab === 'history') loadHistory();
    if (tab === 'report') loadReport();
  }, [tab, loadHistory, loadReport]);

  async function submitBulk(e) {
    e.preventDefault();
    if (!selectedSubject || !selectedDate) {
      return toast('Select a subject and date.', 'danger');
    }
    setBusy(true);
    try {
      const payload = {
        subject: selectedSubject,
        date: selectedDate,
        records: students.map((st) => ({
          student: st._id,
          status: bulkRows[st._id]?.status || 'Present',
          remarks: bulkRows[st._id]?.remarks || '',
        })),
      };
      const res = await api.post('/admin/attendance/bulk', payload);
      toast(res.data.message || 'Attendance saved.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not save attendance.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  function markAll(status) {
    setBulkRows((prev) => {
      const next = { ...prev };
      students.forEach((st) => {
        next[st._id] = { ...(next[st._id] || {}), status };
      });
      return next;
    });
  }

  async function updateRecordStatus(rec, status) {
    try {
      const res = await api.put(`/admin/attendance/${rec._id}`, { status, remarks: rec.remarks });
      setRecords((prev) => prev.map((r) => (r._id === rec._id ? res.data : r)));
      toast('Attendance updated.');
    } catch {
      toast('Could not update attendance.', 'danger');
    }
  }

  async function deleteRecord(rec) {
    if (!(await confirm('Delete this attendance record?'))) return;
    try {
      await api.delete(`/admin/attendance/${rec._id}`);
      setRecords((prev) => prev.filter((r) => r._id !== rec._id));
      toast('Record deleted.');
    } catch {
      toast('Could not delete record.', 'danger');
    }
  }

  function exportReportCsv() {
    downloadCsv(
      'studydesk-attendance-report.csv',
      ['Student', 'Email', 'Present', 'Absent', 'Leave', 'Total', 'Percentage', 'Low Attendance'],
      report.report.map((r) => [
        r.student.name,
        r.student.email,
        r.present,
        r.absent,
        r.leave,
        r.total,
        r.percentage !== null ? `${r.percentage}%` : 'N/A',
        r.isLow ? 'YES' : 'NO',
      ])
    );
  }

  if (loading) return <div className="skeleton" />;

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 mb-3 align-items-center">
        <div className="btn-group btn-group-sm">
          <button className={`btn ${tab === 'mark' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setTab('mark')}>Mark Attendance</button>
          <button className={`btn ${tab === 'history' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setTab('history')}>Records History</button>
          <button className={`btn ${tab === 'report' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setTab('report')}>Reports &amp; Low Attendance</button>
        </div>

        <select className="form-select form-select-sm w-auto ms-auto" value={selectedSubject} onChange={(e) => setSelectedSubject(e.target.value)}>
          <option value="">All Subjects</option>
          {subjects.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.code})</option>)}
        </select>

        {tab === 'mark' && (
          <input type="date" className="form-control form-control-sm w-auto" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} />
        )}
      </div>

      {tab === 'mark' && (
        <form className="card card-body" onSubmit={submitBulk}>
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <h2 className="h6 mb-0">Record Attendance ({students.length} active students)</h2>
            <div className="d-flex gap-2">
              <button type="button" className="btn btn-outline-success btn-sm" onClick={() => markAll('Present')}>All Present</button>
              <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => markAll('Absent')}>All Absent</button>
            </div>
          </div>

          {students.length === 0 ? (
            <p className="small text-secondary mb-0">No active students found.</p>
          ) : (
            <div className="table-responsive">
              <table className="table align-middle mb-3">
                <thead>
                  <tr className="small text-secondary">
                    <th>Student</th>
                    <th>Status</th>
                    <th>Remarks</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((st) => {
                    const row = bulkRows[st._id] || { status: 'Present', remarks: '' };
                    return (
                      <tr key={st._id}>
                        <td>
                          <div className="fw-medium small">{st.name}</div>
                          <div className="small text-secondary">{st.email}</div>
                        </td>
                        <td>
                          <div className="btn-group btn-group-sm">
                            {['Present', 'Absent', 'Leave'].map((status) => (
                              <button
                                key={status}
                                type="button"
                                className={`btn ${row.status === status ? (status === 'Present' ? 'btn-success' : status === 'Absent' ? 'btn-danger' : 'btn-warning') : 'btn-outline-secondary'}`}
                                onClick={() => setBulkRows((prev) => ({ ...prev, [st._id]: { ...row, status } }))}
                              >
                                {status}
                              </button>
                            ))}
                          </div>
                        </td>
                        <td>
                          <input
                            className="form-control form-control-sm"
                            placeholder="Optional note"
                            value={row.remarks}
                            onChange={(e) => setBulkRows((prev) => ({ ...prev, [st._id]: { ...row, remarks: e.target.value } }))}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div>
            <button className="btn btn-primary btn-sm" disabled={busy || students.length === 0}>
              {busy ? 'Saving…' : 'Save Attendance'}
            </button>
          </div>
        </form>
      )}

      {tab === 'history' && (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr className="small text-secondary">
                  <th>Date</th>
                  <th>Student</th>
                  <th>Subject</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {records.length === 0 ? (
                  <tr><td colSpan={5} className="text-center text-secondary small py-4">No attendance records found.</td></tr>
                ) : records.map((r) => (
                  <tr key={r._id}>
                    <td className="small">{new Date(r.date).toLocaleDateString('en-IN')}</td>
                    <td className="small fw-medium">{r.student?.name}</td>
                    <td className="small text-secondary">{r.subject?.name}</td>
                    <td>
                      <select
                        className="form-select form-select-sm w-auto"
                        value={r.status}
                        onChange={(e) => updateRecordStatus(r, e.target.value)}
                      >
                        <option>Present</option>
                        <option>Absent</option>
                        <option>Leave</option>
                      </select>
                    </td>
                    <td className="text-end">
                      <button className="btn btn-outline-danger btn-sm" onClick={() => deleteRecord(r)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'report' && (
        <div>
          {report.lowAttendance.length > 0 && (
            <div className="alert alert-warning py-2 small">
              <strong>Low Attendance Alert (&lt;{report.threshold}%):</strong>{' '}
              {report.lowAttendance.map((r) => `${r.student.name} (${r.percentage}%)`).join(', ')}
            </div>
          )}
          <div className="card card-body">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h2 className="h6 mb-0">Attendance Summary Report</h2>
              <button className="btn btn-outline-secondary btn-sm" onClick={exportReportCsv}>Export CSV</button>
            </div>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr className="small text-secondary">
                    <th>Student</th>
                    <th>Present</th>
                    <th>Absent</th>
                    <th>Leave</th>
                    <th>Total</th>
                    <th>Attendance %</th>
                  </tr>
                </thead>
                <tbody>
                  {report.report.map((r) => (
                    <tr key={r.student._id}>
                      <td className="small fw-medium">{r.student.name}</td>
                      <td className="small">{r.present}</td>
                      <td className="small">{r.absent}</td>
                      <td className="small">{r.leave}</td>
                      <td className="small">{r.total}</td>
                      <td>
                        {r.percentage === null ? (
                          <span className="small text-secondary">N/A</span>
                        ) : (
                          <span className={`badge bg-${r.isLow ? 'danger' : 'success'}-subtle text-${r.isLow ? 'danger' : 'success'}-emphasis`}>
                            {r.percentage}%
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
