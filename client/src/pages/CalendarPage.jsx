import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '../services/api';
import { useApp } from '../context/AppContext';
import { useFeedback } from '../components/Feedback.jsx';

const EVENT_COLORS = {
  study: { bg: '#0F766E', text: '#fff', label: 'Study Session' },
  assignment: { bg: '#D97706', text: '#fff', label: 'Assignment' },
  exam: { bg: '#DC2626', text: '#fff', label: 'Exam' },
  class: { bg: '#0284C7', text: '#fff', label: 'Class' },
  reminder: { bg: '#7C3AED', text: '#fff', label: 'Reminder' },
};

const WEEK_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function toIsoDate(d) {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export default function CalendarPage() {
  const { state } = useApp();
  const { toast, confirm } = useFeedback();
  const [viewMode, setViewMode] = useState('month'); // month | week
  const [cursor, setCursor] = useState(() => new Date());
  const [data, setData] = useState({ events: [], assignments: [], exams: [], timetable: [] });
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadCalendar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/calendar');
      setData(res.data);
    } catch {
      toast('Could not load study calendar.', 'danger');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar]);

  const calendarDays = useMemo(() => {
    if (viewMode === 'week') {
      const start = new Date(cursor);
      start.setDate(cursor.getDate() - cursor.getDay());
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        return { date: d, iso: toIsoDate(d), inMonth: true };
      });
    }
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    const start = new Date(year, month, 1 - first.getDay());
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return { date: d, iso: toIsoDate(d), inMonth: d.getMonth() === month };
    });
  }, [cursor, viewMode]);

  const itemsByDay = useMemo(() => {
    const map = {};
    const add = (iso, item) => {
      if (!iso) return;
      if (!map[iso]) map[iso] = [];
      map[iso].push(item);
    };

    (data.events || []).forEach((ev) => {
      add(String(ev.date).slice(0, 10), {
        id: `ev-${ev._id}`,
        title: ev.title,
        type: ev.type || 'study',
        time: ev.startTime ? `${ev.startTime}${ev.endTime ? `–${ev.endTime}` : ''}` : '',
        editable: true,
        raw: ev,
      });
    });

    (data.assignments || []).forEach((a) => {
      add(String(a.dueDate).slice(0, 10), {
        id: `asg-${a._id}`,
        title: `Due: ${a.title}`,
        type: 'assignment',
        time: a.subject?.code || '',
        editable: false,
      });
    });

    (data.exams || []).forEach((ex) => {
      add(String(ex.examDate).slice(0, 10), {
        id: `ex-${ex._id}`,
        title: `Exam: ${ex.title}`,
        type: 'exam',
        time: ex.startTime || '',
        editable: false,
      });
    });

    calendarDays.forEach(({ date, iso }) => {
      const dayName = DAY_NAMES[date.getDay()];
      (data.timetable || []).forEach((tt) => {
        if (tt.dayOfWeek === dayName) {
          add(iso, {
            id: `tt-${tt._id}-${iso}`,
            title: tt.subject?.name || tt.title || 'Class',
            type: tt.entryType === 'study' ? 'study' : 'class',
            time: tt.startTime || '',
            editable: false,
          });
        }
      });
    });

    return map;
  }, [data, calendarDays]);

  const shiftPeriod = (dir) => {
    const next = new Date(cursor);
    if (viewMode === 'week') next.setDate(cursor.getDate() + dir * 7);
    else next.setMonth(cursor.getMonth() + dir);
    setCursor(next);
  };

  function openNewEvent(iso = toIsoDate(new Date())) {
    setForm({ title: '', type: 'study', date: iso, startTime: '18:00', endTime: '19:00', subject: '', location: '', description: '' });
  }

  function openEditEvent(raw) {
    setForm({
      _id: raw._id,
      title: raw.title,
      type: raw.type || 'study',
      date: String(raw.date).slice(0, 10),
      startTime: raw.startTime || '',
      endTime: raw.endTime || '',
      subject: raw.subject?._id || raw.subject || '',
      location: raw.location || '',
      description: raw.description || '',
    });
  }

  async function saveEvent(e) {
    e.preventDefault();
    if (!form.title.trim() || !form.date) return toast('Title and date are required.', 'danger');
    setBusy(true);
    try {
      const payload = { ...form, title: form.title.trim(), subject: form.subject || null };
      if (form._id) {
        const res = await api.put(`/calendar/${form._id}`, payload);
        setData((prev) => ({ ...prev, events: prev.events.map((x) => (x._id === form._id ? res.data : x)) }));
        toast('Event updated.');
      } else {
        const res = await api.post('/calendar', payload);
        setData((prev) => ({ ...prev, events: [...prev.events, res.data] }));
        toast('Study session added to calendar.');
      }
      setForm(null);
    } catch (err) {
      toast(err.response?.data?.message || 'Could not save event.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function deleteEvent(id) {
    if (!(await confirm('Delete this calendar event?'))) return;
    try {
      await api.delete(`/calendar/${id}`);
      setData((prev) => ({ ...prev, events: prev.events.filter((x) => x._id !== id) }));
      setForm(null);
      toast('Event deleted.');
    } catch {
      toast('Could not delete event.', 'danger');
    }
  }

  const todayIso = toIsoDate(new Date());
  const headerLabel = viewMode === 'month'
    ? cursor.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
    : `Week of ${calendarDays[0].date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${calendarDays[6].date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`;

  if (loading) return <div className="skeleton" />;

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 mb-3 align-items-center">
        <div className="btn-group btn-group-sm">
          <button type="button" className="btn btn-outline-secondary" onClick={() => shiftPeriod(-1)}>← Prev</button>
          <button type="button" className="btn btn-outline-secondary" onClick={() => setCursor(new Date())}>Today</button>
          <button type="button" className="btn btn-outline-secondary" onClick={() => shiftPeriod(1)}>Next →</button>
        </div>
        <h2 className="h6 mb-0 ms-1">{headerLabel}</h2>
        <div className="btn-group btn-group-sm ms-auto">
          <button type="button" className={`btn ${viewMode === 'month' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setViewMode('month')}>Month</button>
          <button type="button" className={`btn ${viewMode === 'week' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setViewMode('week')}>Week</button>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => openNewEvent()}>+ Add Session</button>
      </div>

      {/* Legend */}
      <div className="d-flex flex-wrap gap-2 mb-3 small">
        {Object.entries(EVENT_COLORS).map(([key, cfg]) => (
          <span key={key} className="badge" style={{ background: cfg.bg, color: cfg.text }}>{cfg.label}</span>
        ))}
      </div>

      {form && (
        <form className="card card-body mb-3" onSubmit={saveEvent} noValidate>
          <h3 className="h6 mb-3">{form._id ? 'Edit Calendar Event' : 'Add Study Session / Event'}</h3>
          <div className="row g-3">
            <div className="col-md-5">
              <label className="form-label small mb-1">Title *</label>
              <input className="form-control" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} autoFocus />
            </div>
            <div className="col-md-3">
              <label className="form-label small mb-1">Event type</label>
              <select className="form-select" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="study">Study Session</option>
                <option value="reminder">Reminder</option>
                <option value="class">Extra Class</option>
                <option value="exam">Exam Prep</option>
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Date *</label>
              <input type="date" className="form-control" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div className="col-md-3">
              <label className="form-label small mb-1">Start time</label>
              <input type="time" className="form-control" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
            </div>
            <div className="col-md-3">
              <label className="form-label small mb-1">End time</label>
              <input type="time" className="form-control" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
            </div>
            <div className="col-md-3">
              <label className="form-label small mb-1">Subject</label>
              <select className="form-select" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
                <option value="">General</option>
                {(state.subjects || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label small mb-1">Location</label>
              <input className="form-control" placeholder="Library / Online" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            </div>
          </div>
          <div className="mt-3 d-flex gap-2">
            <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Save Event'}</button>
            {form._id && (
              <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => deleteEvent(form._id)}>Delete</button>
            )}
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="card card-body">
        <div className="cal-grid mb-2 text-center small fw-semibold text-secondary">
          {WEEK_DAYS.map((d) => <div key={d}>{d}</div>)}
        </div>
        <div className="cal-grid">
          {calendarDays.map(({ date, iso, inMonth }) => {
            const list = itemsByDay[iso] || [];
            return (
              <div
                key={iso}
                className={`cal-cell ${inMonth ? '' : 'muted'} ${iso === todayIso ? 'today' : ''}`}
                onDoubleClick={() => openNewEvent(iso)}
              >
                <div className="d-flex justify-content-between align-items-center">
                  <span className="small fw-semibold">{date.getDate()}</span>
                  <button
                    type="button"
                    className="btn btn-link btn-sm p-0 text-secondary text-decoration-none"
                    style={{ fontSize: 12 }}
                    title="Add session on this day"
                    onClick={() => openNewEvent(iso)}
                  >
                    +
                  </button>
                </div>
                {list.slice(0, viewMode === 'week' ? 8 : 3).map((item) => {
                  const cfg = EVENT_COLORS[item.type] || EVENT_COLORS.study;
                  return (
                    <span
                      key={item.id}
                      className="cal-chip"
                      style={{ background: cfg.bg, color: cfg.text }}
                      title={`${item.title}${item.time ? ` (${item.time})` : ''}`}
                      onClick={() => { if (item.editable) openEditEvent(item.raw); }}
                    >
                      {item.time ? `${item.time} ` : ''}{item.title}
                    </span>
                  );
                })}
                {viewMode === 'month' && list.length > 3 && (
                  <div className="small text-secondary mt-1" style={{ fontSize: 10 }}>+{list.length - 3} more</div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
