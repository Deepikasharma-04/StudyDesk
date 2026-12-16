import { useCallback, useEffect, useState } from 'react';
import api from '../services/api';
import { useApp } from '../context/AppContext';
import { useFeedback } from '../components/Feedback.jsx';
import { BarChart, DonutChart } from '../components/Charts.jsx';

const STATUS_TONE = { Present: 'success', Absent: 'danger', Leave: 'warning' };

export default function AttendancePage() {
  const { state } = useApp();
  const { toast } = useFeedback();
  const [data, setData] = useState({ summary: { total: 0, present: 0, absent: 0, leave: 0, percentage: 0 }, subjectStats: [], monthlyStats: [], records: [] });
  const [loading, setLoading] = useState(true);
  const [subject, setSubject] = useState('');
  const [month, setMonth] = useState('');

  const loadAttendance = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/attendance/my', { params: { subject, month } });
      setData(res.data);
    } catch {
      toast('Could not load attendance records.', 'danger');
    } finally {
      setLoading(false);
    }
  }, [subject, month, toast]);

  useEffect(() => {
    loadAttendance();
  }, [loadAttendance]);

  if (loading) return <div className="skeleton" />;

  const { summary, subjectStats, monthlyStats, records } = data;

  return (
    <div>
      <div className="row g-3 mb-3">
        <div className="col-md-4">
          <div className="card card-body d-flex flex-row align-items-center gap-3 h-100">
            <DonutChart percentage={summary.percentage} size={86} color={summary.percentage >= 75 ? '#0F766E' : '#DC2626'} />
            <div>
              <div className="small text-secondary">Overall Attendance</div>
              <div className="fs-4 fw-semibold">{summary.percentage}%</div>
              <div className="small text-secondary">{summary.total} classes recorded</div>
            </div>
          </div>
        </div>
        <div className="col-4 col-md">
          <div className="card card-body h-100">
            <div className="small text-secondary">Present</div>
            <div className="fs-3 fw-semibold text-success">{summary.present}</div>
          </div>
        </div>
        <div className="col-4 col-md">
          <div className="card card-body h-100">
            <div className="small text-secondary">Absent</div>
            <div className="fs-3 fw-semibold text-danger">{summary.absent}</div>
          </div>
        </div>
        <div className="col-4 col-md">
          <div className="card card-body h-100">
            <div className="small text-secondary">Leave</div>
            <div className="fs-3 fw-semibold text-warning">{summary.leave}</div>
          </div>
        </div>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-lg-6">
          <div className="card card-body h-100">
            <h2 className="h6 mb-3">Subject-Wise Attendance</h2>
            {subjectStats.length === 0 ? (
              <p className="small text-secondary mb-0">No attendance recorded yet.</p>
            ) : (
              subjectStats.map((s) => (
                <div key={s.subjectId} className="mb-3">
                  <div className="d-flex justify-content-between small mb-1">
                    <span className="fw-medium">{s.name} {s.code ? `(${s.code})` : ''}</span>
                    <span>{s.present}/{s.total} ({s.percentage}%)</span>
                  </div>
                  <div className="progress" style={{ height: 7 }}>
                    <div className="progress-bar" style={{ width: `${s.percentage}%`, background: s.percentage >= 75 ? '#0F766E' : '#DC2626' }} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="col-lg-6">
          <div className="card card-body h-100">
            <h2 className="h6 mb-2">Monthly Attendance (%)</h2>
            <BarChart
              data={monthlyStats.map((m) => ({ label: m.month, value: m.percentage }))}
              unit="%"
              height={160}
            />
          </div>
        </div>
      </div>

      <div className="card card-body">
        <div className="d-flex flex-wrap gap-2 mb-3 align-items-center">
          <h2 className="h6 mb-0 me-auto">Attendance History</h2>
          <select className="form-select form-select-sm w-auto" value={subject} onChange={(e) => setSubject(e.target.value)}>
            <option value="">All subjects</option>
            {(state.subjects || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
          </select>
          <input type="month" className="form-control form-control-sm w-auto" value={month} onChange={(e) => setMonth(e.target.value)} />
          {(subject || month) && (
            <button className="btn btn-outline-secondary btn-sm" onClick={() => { setSubject(''); setMonth(''); }}>Reset</button>
          )}
        </div>

        {records.length === 0 ? (
          <p className="small text-secondary mb-0">No records match the selected filters.</p>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr className="small text-secondary">
                  <th>Date</th>
                  <th>Subject</th>
                  <th>Status</th>
                  <th>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r._id}>
                    <td className="small">{new Date(r.date).toLocaleDateString('en-IN')}</td>
                    <td className="small fw-medium">{r.subject?.name || 'General'}</td>
                    <td>
                      <span className={`badge bg-${STATUS_TONE[r.status]}-subtle text-${STATUS_TONE[r.status]}-emphasis`}>{r.status}</span>
                    </td>
                    <td className="small text-secondary">{r.remarks || '—'}</td>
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
