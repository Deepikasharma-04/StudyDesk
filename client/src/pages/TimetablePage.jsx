import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { useApp } from '../context/AppContext';
import { useFeedback } from '../components/Feedback.jsx';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const EMPTY_ENTRY = { title: '', subject: '', teacher: '', dayOfWeek: 'Monday', startTime: '17:00', endTime: '18:00', classroom: 'Self Study' };

export default function TimetablePage() {
  const { state } = useApp();
  const { toast, confirm } = useFeedback();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('weekly'); // daily | weekly
  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  const [selectedDay, setSelectedDay] = useState(DAYS.includes(todayName) ? todayName : 'Monday');
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadTimetable = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/timetable');
      setEntries(res.data);
    } catch {
      toast('Could not load timetable.', 'danger');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadTimetable();
  }, [loadTimetable]);

  const upcomingToday = useMemo(() => {
    const nowTime = new Date().toTimeString().slice(0, 5);
    return entries.filter((e) => e.dayOfWeek === todayName && e.endTime >= nowTime);
  }, [entries, todayName]);

  async function handleSubmit(e) {
    e.preventDefault();
    if ((!form.title.trim() && !form.subject) || !form.startTime || !form.endTime) {
      return toast('Subject or title, start time, and end time are required.', 'danger');
    }
    setBusy(true);
    try {
      const payload = { ...form, subject: form.subject || null };
      if (form._id) {
        const res = await api.put(`/timetable/${form._id}`, payload);
        setEntries((prev) => prev.map((x) => (x._id === form._id ? res.data : x)));
        toast('Study session updated.');
      } else {
        const res = await api.post('/timetable', payload);
        setEntries((prev) => [...prev, res.data]);
        toast('Personal study session added.');
      }
      setForm(null);
    } catch (err) {
      toast(err.response?.data?.message || 'Could not save timetable entry.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(item) {
    if (!(await confirm('Remove this personal study session?'))) return;
    try {
      await api.delete(`/timetable/${item._id}`);
      setEntries((prev) => prev.filter((x) => x._id !== item._id));
      toast('Session removed.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not delete entry.', 'danger');
    }
  }

  if (loading) return <div className="skeleton" />;

  const visibleDays = viewMode === 'daily' ? [selectedDay] : DAYS;

  return (
    <div>
      <div className="card card-body mb-3">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <div>
            <h2 className="h6 mb-1">Upcoming Today ({todayName})</h2>
            <div className="small text-secondary">
              {upcomingToday.length === 0
                ? 'No remaining classes or study sessions scheduled for today.'
                : upcomingToday.map((u) => `${u.subject?.name || u.title} (${u.startTime}–${u.endTime}${u.classroom ? `, ${u.classroom}` : ''})`).join(' · ')}
            </div>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <div className="btn-group btn-group-sm">
              <button className={`btn ${viewMode === 'weekly' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setViewMode('weekly')}>Weekly</button>
              <button className={`btn ${viewMode === 'daily' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setViewMode('daily')}>Daily</button>
            </div>
            {viewMode === 'daily' && (
              <select className="form-select form-select-sm w-auto" value={selectedDay} onChange={(e) => setSelectedDay(e.target.value)}>
                {DAYS.map((d) => <option key={d}>{d}</option>)}
              </select>
            )}
            <button className="btn btn-primary btn-sm" onClick={() => setForm({ ...EMPTY_ENTRY, dayOfWeek: selectedDay })}>
              + Add Study Session
            </button>
          </div>
        </div>
      </div>

      {form && (
        <form className="card card-body mb-3" onSubmit={handleSubmit} noValidate>
          <h3 className="h6 mb-3">{form._id ? 'Edit Personal Study Session' : 'Add Personal Study Session'}</h3>
          <div className="row g-3">
            <div className="col-md-4">
              <label className="form-label small mb-1">Session title</label>
              <input className="form-control" placeholder="e.g. DSA Problem Solving" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} autoFocus />
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Subject</label>
              <select className="form-select" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
                <option value="">General Study</option>
                {(state.subjects || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Day</label>
              <select className="form-select" value={form.dayOfWeek} onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value })}>
                {DAYS.map((d) => <option key={d}>{d}</option>)}
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label small mb-1">Start time *</label>
              <input type="time" className="form-control" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
            </div>
            <div className="col-md-3">
              <label className="form-label small mb-1">End time *</label>
              <input type="time" className="form-control" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
            </div>
            <div className="col-md-3">
              <label className="form-label small mb-1">Location / Room</label>
              <input className="form-control" value={form.classroom} onChange={(e) => setForm({ ...form, classroom: e.target.value })} />
            </div>
            <div className="col-md-3">
              <label className="form-label small mb-1">Mentor / Notes</label>
              <input className="form-control" value={form.teacher} onChange={(e) => setForm({ ...form, teacher: e.target.value })} />
            </div>
          </div>
          <div className="mt-3 d-flex gap-2">
            <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Save Session'}</button>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="row g-3">
        {visibleDays.map((day) => {
          const dayItems = entries
            .filter((e) => e.dayOfWeek === day)
            .sort((a, b) => String(a.startTime).localeCompare(String(b.startTime)));
          return (
            <div key={day} className={viewMode === 'daily' ? 'col-12' : 'col-12 col-md-6 col-xl-4'}>
              <div className={`card card-body h-100 ${day === todayName ? 'border-primary-subtle' : ''}`}>
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <h3 className="h6 mb-0">{day} {day === todayName && <span className="pill ms-1">Today</span>}</h3>
                  <span className="small text-secondary">{dayItems.length} slot(s)</span>
                </div>
                {dayItems.length === 0 ? (
                  <p className="small text-secondary mb-0">No scheduled sessions.</p>
                ) : (
                  <div className="d-grid gap-2">
                    {dayItems.map((item) => {
                      const isPersonal = !item.isShared;
                      return (
                        <div key={item._id} className="border rounded p-2 small">
                          <div className="d-flex justify-content-between align-items-start gap-2">
                            <div className="fw-medium">{item.subject?.name || item.title}</div>
                            <span className={`badge bg-${isPersonal ? 'info' : item.entryType === 'lab' ? 'warning' : 'primary'}-subtle text-${isPersonal ? 'info' : item.entryType === 'lab' ? 'warning' : 'primary'}-emphasis text-capitalize`}>
                              {isPersonal ? 'Personal' : item.entryType}
                            </span>
                          </div>
                          <div className="text-secondary mt-1">
                            {item.startTime} – {item.endTime}
                            {item.classroom ? ` · ${item.classroom}` : ''}
                            {(item.teacher || item.subject?.faculty) ? ` · ${item.teacher || item.subject?.faculty}` : ''}
                          </div>
                          {isPersonal && (
                            <div className="d-flex gap-2 mt-2">
                              <button
                                className="btn btn-outline-secondary btn-sm py-0 px-2"
                                onClick={() => setForm({
                                  _id: item._id,
                                  title: item.title || '',
                                  subject: item.subject?._id || item.subject || '',
                                  teacher: item.teacher || '',
                                  dayOfWeek: item.dayOfWeek,
                                  startTime: item.startTime,
                                  endTime: item.endTime,
                                  classroom: item.classroom || '',
                                })}
                              >
                                Edit
                              </button>
                              <button className="btn btn-outline-danger btn-sm py-0 px-2" onClick={() => handleDelete(item)}>Delete</button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
