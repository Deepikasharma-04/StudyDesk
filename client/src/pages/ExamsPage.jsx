import { useCallback, useEffect, useState } from 'react';
import api from '../services/api';
import { useApp } from '../context/AppContext';
import { useFeedback } from '../components/Feedback.jsx';

function countdownLabel(dateStr) {
  const diff = Math.ceil((new Date(dateStr).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5);
  if (diff < 0) return { text: 'Completed', tone: 'secondary' };
  if (diff === 0) return { text: 'Today!', tone: 'danger' };
  if (diff === 1) return { text: 'Tomorrow', tone: 'warning' };
  return { text: `In ${diff} days`, tone: diff <= 7 ? 'warning' : 'primary' };
}

export default function ExamsPage() {
  const { state } = useApp();
  const { toast, confirm } = useFeedback();
  const [data, setData] = useState({ exams: [], plans: [] });
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadExams = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/exams');
      setData(res.data);
    } catch {
      toast('Could not load exam schedule.', 'danger');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadExams();
  }, [loadExams]);

  function openNewPlan(exam = null) {
    setForm({
      title: exam ? `${exam.title} Revision` : '',
      exam: exam?._id || '',
      subject: exam?.subject?._id || exam?.subject || '',
      targetDate: exam?.examDate ? exam.examDate.slice(0, 10) : '',
      notes: '',
      topicsText: exam?.syllabus ? exam.syllabus.split(',').map((s) => s.trim()).filter(Boolean).join('\n') : '',
    });
  }

  async function savePlan(e) {
    e.preventDefault();
    if (!form.title.trim()) return toast('Revision plan title is required.', 'danger');
    setBusy(true);
    try {
      const topics = form.topicsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((t) => ({ title: t, done: false }));

      const payload = {
        title: form.title.trim(),
        exam: form.exam || null,
        subject: form.subject || null,
        targetDate: form.targetDate || null,
        notes: form.notes.trim(),
        ...(form._id ? {} : { topics }),
      };

      if (form._id) {
        const res = await api.put(`/exams/plans/${form._id}`, payload);
        setData((prev) => ({ ...prev, plans: prev.plans.map((p) => (p._id === form._id ? res.data : p)) }));
        toast('Revision plan updated.');
      } else {
        const res = await api.post('/exams/plans', payload);
        setData((prev) => ({ ...prev, plans: [...prev.plans, res.data] }));
        toast('Revision plan created.');
      }
      setForm(null);
    } catch (err) {
      toast(err.response?.data?.message || 'Could not save revision plan.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function toggleTopic(plan, idx) {
    const nextTopics = plan.topics.map((t, i) => (i === idx ? { ...t, done: !t.done } : t));
    try {
      const res = await api.put(`/exams/plans/${plan._id}`, { topics: nextTopics });
      setData((prev) => ({ ...prev, plans: prev.plans.map((p) => (p._id === plan._id ? res.data : p)) }));
    } catch {
      toast('Could not update topic.', 'danger');
    }
  }

  async function deletePlan(plan) {
    if (!(await confirm(`Delete revision plan "${plan.title}"?`))) return;
    try {
      await api.delete(`/exams/plans/${plan._id}`);
      setData((prev) => ({ ...prev, plans: prev.plans.filter((p) => p._id !== plan._id) }));
      toast('Revision plan deleted.');
    } catch {
      toast('Could not delete plan.', 'danger');
    }
  }

  if (loading) return <div className="skeleton" />;

  return (
    <div className="row g-3">
      <div className="col-lg-6">
        <div className="card card-body h-100">
          <h2 className="h6 mb-3">Upcoming &amp; Scheduled Examinations</h2>
          {data.exams.length === 0 ? (
            <p className="small text-secondary mb-0">No examinations have been scheduled yet.</p>
          ) : (
            <div className="d-grid gap-2">
              {data.exams.map((ex) => {
                const cd = countdownLabel(ex.examDate);
                return (
                  <div key={ex._id} className="border rounded p-3">
                    <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                      <div>
                        <div className="fw-medium">{ex.title}</div>
                        <div className="small text-secondary">
                          {ex.subject?.name} ({ex.subject?.code}) · {new Date(ex.examDate).toLocaleDateString('en-IN')} at {ex.startTime}
                        </div>
                      </div>
                      <span className={`badge bg-${cd.tone}-subtle text-${cd.tone}-emphasis`}>{cd.text}</span>
                    </div>
                    <div className="small text-secondary mb-2">
                      Room: {ex.room || 'TBA'} · Duration: {ex.durationMinutes} min · Max Marks: {ex.totalMarks}
                      {ex.syllabus && <div>Syllabus: {ex.syllabus}</div>}
                    </div>
                    <button className="btn btn-outline-primary btn-sm" onClick={() => openNewPlan(ex)}>
                      + Create Revision Plan
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="col-lg-6">
        <div className="card card-body h-100">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h2 className="h6 mb-0">My Revision Plans ({data.plans.length})</h2>
            <button className="btn btn-primary btn-sm" onClick={() => openNewPlan()}>+ New Plan</button>
          </div>

          {form && (
            <form className="border rounded p-3 mb-3" onSubmit={savePlan} noValidate>
              <h3 className="h6 mb-2">{form._id ? 'Edit Revision Plan' : 'New Revision Plan'}</h3>
              <div className="mb-2">
                <label className="form-label small mb-1">Plan title *</label>
                <input className="form-control form-control-sm" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} autoFocus />
              </div>
              <div className="row g-2 mb-2">
                <div className="col-6">
                  <label className="form-label small mb-1">Subject</label>
                  <select className="form-select form-select-sm" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
                    <option value="">General</option>
                    {(state.subjects || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
                  </select>
                </div>
                <div className="col-6">
                  <label className="form-label small mb-1">Target date</label>
                  <input type="date" className="form-control form-control-sm" value={form.targetDate} onChange={(e) => setForm({ ...form, targetDate: e.target.value })} />
                </div>
              </div>
              {!form._id && (
                <div className="mb-2">
                  <label className="form-label small mb-1">Topics checklist (one per line)</label>
                  <textarea rows={3} className="form-control form-control-sm" placeholder={'Unit 1: Trees\nUnit 2: Graphs\nPast papers'} value={form.topicsText} onChange={(e) => setForm({ ...form, topicsText: e.target.value })} />
                </div>
              )}
              <div className="mb-2">
                <label className="form-label small mb-1">Notes</label>
                <input className="form-control form-control-sm" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </div>
              <div className="d-flex gap-2">
                <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Save Plan'}</button>
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setForm(null)}>Cancel</button>
              </div>
            </form>
          )}

          {data.plans.length === 0 ? (
            <p className="small text-secondary mb-0">No revision plans yet. Create one from an upcoming exam or click &ldquo;+ New Plan&rdquo;.</p>
          ) : (
            <div className="d-grid gap-3">
              {data.plans.map((p) => (
                <div key={p._id} className="border rounded p-3">
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                    <div>
                      <div className="fw-medium">{p.title}</div>
                      <div className="small text-secondary">
                        {p.subject?.name || 'General'}
                        {p.targetDate ? ` · Target ${p.targetDate.slice(0, 10)}` : ''}
                      </div>
                    </div>
                    <span className="pill">{p.progress}% ready</span>
                  </div>
                  <div className="progress mb-2" style={{ height: 6 }}>
                    <div className="progress-bar" style={{ width: `${p.progress}%`, background: '#0F766E' }} />
                  </div>
                  {p.topics?.length > 0 && (
                    <div className="d-grid gap-1 mb-2">
                      {p.topics.map((t, idx) => (
                        <label key={idx} className="small d-flex align-items-center gap-2">
                          <input type="checkbox" className="form-check-input mt-0" checked={t.done} onChange={() => toggleTopic(p, idx)} />
                          <span className={t.done ? 'text-decoration-line-through text-secondary' : ''}>{t.title}</span>
                        </label>
                      ))}
                    </div>
                  )}
                  {p.notes && <div className="small text-secondary mb-2">{p.notes}</div>}
                  <div className="d-flex gap-2">
                    <button className="btn btn-outline-danger btn-sm py-0 px-2" onClick={() => deletePlan(p)}>Delete</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
