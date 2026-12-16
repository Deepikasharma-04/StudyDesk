import { useEffect, useState } from 'react';
import api from '../../services/api';
import { useFeedback } from '../../components/Feedback.jsx';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const EMPTY_TT = { subject: '', title: '', teacher: '', dayOfWeek: 'Monday', startTime: '09:00', endTime: '10:30', classroom: '', entryType: 'class' };
const EMPTY_EX = { title: '', subject: '', examDate: '', startTime: '10:00', durationMinutes: 120, room: '', syllabus: '', totalMarks: 100 };

export default function AdminTimetable() {
  const { toast, confirm } = useFeedback();
  const [tab, setTab] = useState('timetable'); // timetable | exams
  const [timetable, setTimetable] = useState([]);
  const [exams, setExams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [ttForm, setTtForm] = useState(null);
  const [exForm, setExForm] = useState(null);
  const [busy, setBusy] = useState(false);

  async function loadAll() {
    setLoading(true);
    try {
      const [ttRes, exRes, subRes] = await Promise.all([
        api.get('/admin/timetable'),
        api.get('/admin/exams'),
        api.get('/admin/subjects'),
      ]);
      setTimetable(ttRes.data);
      setExams(exRes.data);
      setSubjects(subRes.data);
    } catch {
      toast('Could not load schedules.', 'danger');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function saveTimetable(e) {
    e.preventDefault();
    if ((!ttForm.subject && !ttForm.title.trim()) || !ttForm.startTime || !ttForm.endTime) {
      return toast('Subject (or title), start time, and end time are required.', 'danger');
    }
    setBusy(true);
    try {
      const payload = { ...ttForm, subject: ttForm.subject || null };
      if (ttForm._id) {
        const res = await api.put(`/admin/timetable/${ttForm._id}`, payload);
        setTimetable((prev) => prev.map((x) => (x._id === ttForm._id ? res.data : x)));
        toast('Timetable entry updated.');
      } else {
        const res = await api.post('/admin/timetable', payload);
        setTimetable((prev) => [...prev, res.data]);
        toast('Class added to timetable.');
      }
      setTtForm(null);
    } catch (err) {
      toast(err.response?.data?.message || 'Could not save timetable entry.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function deleteTimetable(item) {
    if (!(await confirm('Delete this timetable entry?'))) return;
    try {
      await api.delete(`/admin/timetable/${item._id}`);
      setTimetable((prev) => prev.filter((x) => x._id !== item._id));
      toast('Timetable entry deleted.');
    } catch {
      toast('Could not delete entry.', 'danger');
    }
  }

  async function saveExam(e) {
    e.preventDefault();
    if (!exForm.title.trim() || !exForm.subject || !exForm.examDate) {
      return toast('Exam title, subject, and date are required.', 'danger');
    }
    setBusy(true);
    try {
      if (exForm._id) {
        const res = await api.put(`/admin/exams/${exForm._id}`, exForm);
        setExams((prev) => prev.map((x) => (x._id === exForm._id ? res.data : x)));
        toast('Exam updated.');
      } else {
        const res = await api.post('/admin/exams', exForm);
        setExams((prev) => [...prev, res.data]);
        toast('Exam scheduled & students notified.');
      }
      setExForm(null);
    } catch (err) {
      toast(err.response?.data?.message || 'Could not save exam.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function deleteExam(ex) {
    if (!(await confirm(`Delete exam "${ex.title}"?`))) return;
    try {
      await api.delete(`/admin/exams/${ex._id}`);
      setExams((prev) => prev.filter((x) => x._id !== ex._id));
      toast('Exam deleted.');
    } catch {
      toast('Could not delete exam.', 'danger');
    }
  }

  if (loading) return <div className="skeleton" />;

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 mb-3 align-items-center">
        <div className="btn-group btn-group-sm">
          <button className={`btn ${tab === 'timetable' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setTab('timetable')}>
            Class Timetable ({timetable.length})
          </button>
          <button className={`btn ${tab === 'exams' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setTab('exams')}>
            Examination Schedule ({exams.length})
          </button>
        </div>
        {tab === 'timetable' ? (
          <button className="btn btn-primary btn-sm ms-auto" onClick={() => setTtForm({ ...EMPTY_TT })}>+ Add Class Slot</button>
        ) : (
          <button className="btn btn-primary btn-sm ms-auto" onClick={() => setExForm({ ...EMPTY_EX })}>+ Schedule Exam</button>
        )}
      </div>

      {tab === 'timetable' ? (
        <>
          {ttForm && (
            <form className="card card-body mb-3" onSubmit={saveTimetable} noValidate>
              <h2 className="h6 mb-3">{ttForm._id ? 'Edit Class Entry' : 'Add Class Schedule'}</h2>
              <div className="row g-3">
                <div className="col-md-4">
                  <label className="form-label small mb-1">Subject</label>
                  <select className="form-select" value={ttForm.subject} onChange={(e) => setTtForm({ ...ttForm, subject: e.target.value })}>
                    <option value="">Select subject</option>
                    {subjects.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.code})</option>)}
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label small mb-1">Custom Title (optional)</label>
                  <input className="form-control" placeholder="e.g. Doubt Clearing" value={ttForm.title} onChange={(e) => setTtForm({ ...ttForm, title: e.target.value })} />
                </div>
                <div className="col-md-4">
                  <label className="form-label small mb-1">Teacher</label>
                  <input className="form-control" value={ttForm.teacher} onChange={(e) => setTtForm({ ...ttForm, teacher: e.target.value })} />
                </div>
                <div className="col-md-3">
                  <label className="form-label small mb-1">Day of week</label>
                  <select className="form-select" value={ttForm.dayOfWeek} onChange={(e) => setTtForm({ ...ttForm, dayOfWeek: e.target.value })}>
                    {DAYS.map((d) => <option key={d}>{d}</option>)}
                  </select>
                </div>
                <div className="col-md-2">
                  <label className="form-label small mb-1">Start *</label>
                  <input type="time" className="form-control" value={ttForm.startTime} onChange={(e) => setTtForm({ ...ttForm, startTime: e.target.value })} />
                </div>
                <div className="col-md-2">
                  <label className="form-label small mb-1">End *</label>
                  <input type="time" className="form-control" value={ttForm.endTime} onChange={(e) => setTtForm({ ...ttForm, endTime: e.target.value })} />
                </div>
                <div className="col-md-3">
                  <label className="form-label small mb-1">Classroom</label>
                  <input className="form-control" placeholder="Room 204 / Lab 1" value={ttForm.classroom} onChange={(e) => setTtForm({ ...ttForm, classroom: e.target.value })} />
                </div>
                <div className="col-md-2">
                  <label className="form-label small mb-1">Type</label>
                  <select className="form-select" value={ttForm.entryType} onChange={(e) => setTtForm({ ...ttForm, entryType: e.target.value })}>
                    <option value="class">Class</option>
                    <option value="lab">Lab</option>
                  </select>
                </div>
              </div>
              <div className="mt-3 d-flex gap-2">
                <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Save Entry'}</button>
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setTtForm(null)}>Cancel</button>
              </div>
            </form>
          )}

          <div className="card">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr className="small text-secondary">
                    <th>Day</th>
                    <th>Time</th>
                    <th>Subject</th>
                    <th>Teacher</th>
                    <th>Classroom</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {timetable.length === 0 ? (
                    <tr><td colSpan={6} className="text-center text-secondary small py-4">No timetable entries yet.</td></tr>
                  ) : timetable.map((item) => (
                    <tr key={item._id}>
                      <td className="fw-medium small">{item.dayOfWeek}</td>
                      <td className="small">{item.startTime} – {item.endTime}</td>
                      <td className="small">{item.subject?.name || item.title} <span className="pill text-capitalize ms-1">{item.entryType}</span></td>
                      <td className="small text-secondary">{item.teacher || item.subject?.faculty || '—'}</td>
                      <td className="small text-secondary">{item.classroom || '—'}</td>
                      <td className="text-end text-nowrap">
                        <button
                          className="btn btn-outline-secondary btn-sm me-1"
                          onClick={() => setTtForm({
                            _id: item._id,
                            subject: item.subject?._id || item.subject || '',
                            title: item.title || '',
                            teacher: item.teacher || '',
                            dayOfWeek: item.dayOfWeek,
                            startTime: item.startTime,
                            endTime: item.endTime,
                            classroom: item.classroom || '',
                            entryType: item.entryType || 'class',
                          })}
                        >
                          Edit
                        </button>
                        <button className="btn btn-outline-danger btn-sm" onClick={() => deleteTimetable(item)}>Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <>
          {exForm && (
            <form className="card card-body mb-3" onSubmit={saveExam} noValidate>
              <h2 className="h6 mb-3">{exForm._id ? 'Edit Exam' : 'Schedule Examination'}</h2>
              <div className="row g-3">
                <div className="col-md-5">
                  <label className="form-label small mb-1">Exam title *</label>
                  <input className="form-control" value={exForm.title} onChange={(e) => setExForm({ ...exForm, title: e.target.value })} autoFocus />
                </div>
                <div className="col-md-4">
                  <label className="form-label small mb-1">Subject *</label>
                  <select className="form-select" value={exForm.subject} onChange={(e) => setExForm({ ...exForm, subject: e.target.value })}>
                    <option value="">Select subject</option>
                    {subjects.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.code})</option>)}
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="form-label small mb-1">Exam date *</label>
                  <input type="date" className="form-control" value={exForm.examDate} onChange={(e) => setExForm({ ...exForm, examDate: e.target.value })} />
                </div>
                <div className="col-md-3">
                  <label className="form-label small mb-1">Start time</label>
                  <input type="time" className="form-control" value={exForm.startTime} onChange={(e) => setExForm({ ...exForm, startTime: e.target.value })} />
                </div>
                <div className="col-md-3">
                  <label className="form-label small mb-1">Duration (min)</label>
                  <input type="number" min={15} className="form-control" value={exForm.durationMinutes} onChange={(e) => setExForm({ ...exForm, durationMinutes: Number(e.target.value) })} />
                </div>
                <div className="col-md-3">
                  <label className="form-label small mb-1">Room / Hall</label>
                  <input className="form-control" value={exForm.room} onChange={(e) => setExForm({ ...exForm, room: e.target.value })} />
                </div>
                <div className="col-md-3">
                  <label className="form-label small mb-1">Total Marks</label>
                  <input type="number" min={1} className="form-control" value={exForm.totalMarks} onChange={(e) => setExForm({ ...exForm, totalMarks: Number(e.target.value) })} />
                </div>
                <div className="col-12">
                  <label className="form-label small mb-1">Syllabus (comma separated topics)</label>
                  <input className="form-control" value={exForm.syllabus} onChange={(e) => setExForm({ ...exForm, syllabus: e.target.value })} />
                </div>
              </div>
              <div className="mt-3 d-flex gap-2">
                <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Save Exam'}</button>
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setExForm(null)}>Cancel</button>
              </div>
            </form>
          )}

          <div className="card">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr className="small text-secondary">
                    <th>Exam</th>
                    <th>Subject</th>
                    <th>Date &amp; Time</th>
                    <th>Room</th>
                    <th>Marks</th>
                    <th className="text-end">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {exams.length === 0 ? (
                    <tr><td colSpan={6} className="text-center text-secondary small py-4">No examinations scheduled yet.</td></tr>
                  ) : exams.map((ex) => (
                    <tr key={ex._id}>
                      <td className="fw-medium small">{ex.title}</td>
                      <td className="small text-secondary">{ex.subject?.name}</td>
                      <td className="small">{ex.examDate?.slice(0, 10)} · {ex.startTime}</td>
                      <td className="small text-secondary">{ex.room || 'TBA'}</td>
                      <td className="small">{ex.totalMarks}</td>
                      <td className="text-end text-nowrap">
                        <button
                          className="btn btn-outline-secondary btn-sm me-1"
                          onClick={() => setExForm({
                            _id: ex._id,
                            title: ex.title,
                            subject: ex.subject?._id || ex.subject || '',
                            examDate: (ex.examDate || '').slice(0, 10),
                            startTime: ex.startTime || '10:00',
                            durationMinutes: ex.durationMinutes || 120,
                            room: ex.room || '',
                            syllabus: ex.syllabus || '',
                            totalMarks: ex.totalMarks || 100,
                          })}
                        >
                          Edit
                        </button>
                        <button className="btn btn-outline-danger btn-sm" onClick={() => deleteExam(ex)}>Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
