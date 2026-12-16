import { useCallback, useEffect, useState } from 'react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext.jsx';
import { useFeedback } from '../components/Feedback.jsx';

export default function AchievementsPage() {
  const { user } = useAuth();
  const { toast, confirm } = useFeedback();
  const [analytics, setAnalytics] = useState(null);
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/analytics/student');
      setAnalytics(res.data);
      setGoals(res.data.goals || []);
    } catch {
      toast('Could not load goals & achievements.', 'danger');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function saveGoal(e) {
    e.preventDefault();
    if (!form.title.trim()) return toast('Goal title is required.', 'danger');
    setBusy(true);
    try {
      if (form._id) {
        const res = await api.put(`/analytics/goals/${form._id}`, form);
        setGoals((prev) => prev.map((g) => (g._id === form._id ? res.data : g)));
        toast('Milestone updated.');
      } else {
        const res = await api.post('/analytics/goals', form);
        setGoals((prev) => [res.data, ...prev]);
        toast('Study goal created.');
      }
      setForm(null);
    } catch (err) {
      toast(err.response?.data?.message || 'Could not save goal.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function incrementGoal(g, delta) {
    const nextVal = Math.min(Math.max((g.currentValue || 0) + delta, 0), g.targetValue);
    try {
      const res = await api.put(`/analytics/goals/${g._id}`, {
        currentValue: nextVal,
        completed: nextVal >= g.targetValue,
      });
      setGoals((prev) => prev.map((x) => (x._id === g._id ? res.data : x)));
    } catch {
      toast('Could not update progress.', 'danger');
    }
  }

  async function deleteGoal(g) {
    if (!(await confirm(`Delete goal "${g.title}"?`))) return;
    try {
      await api.delete(`/analytics/goals/${g._id}`);
      setGoals((prev) => prev.filter((x) => x._id !== g._id));
      toast('Goal deleted.');
    } catch {
      toast('Could not delete goal.', 'danger');
    }
  }

  if (loading) return <div className="skeleton" />;

  const overview = analytics?.overview || {};
  const badges = analytics?.badges || [];
  const earnedCount = badges.filter((b) => b.earned).length;
  const weeklyHoursTarget = user?.weeklyGoalHours || 10;
  const weeklyMinutes = (analytics?.dailyStudy || []).reduce((s, d) => s + (d.minutes || 0), 0);
  const weeklyHours = Number((weeklyMinutes / 60).toFixed(1));
  const weeklyPct = Math.min(Math.round((weeklyHours / weeklyHoursTarget) * 100), 100);

  return (
    <div>
      <div className="row g-3 mb-3">
        <div className="col-md-4">
          <div className="card card-body h-100">
            <div className="small text-secondary">Current Study Streak</div>
            <div className="fs-3 fw-semibold">{overview.currentStreak || 0} day(s)</div>
            <div className="small text-secondary">Longest streak: {overview.longestStreak || 0} day(s)</div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card card-body h-100">
            <div className="small text-secondary">Weekly Study Goal</div>
            <div className="fs-3 fw-semibold">{weeklyHours} / {weeklyHoursTarget}h</div>
            <div className="progress mt-2" style={{ height: 6 }}>
              <div className="progress-bar" style={{ width: `${weeklyPct}%`, background: '#0F766E' }} />
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card card-body h-100">
            <div className="small text-secondary">Achievement Badges</div>
            <div className="fs-3 fw-semibold">{earnedCount} / {badges.length}</div>
            <div className="small text-secondary">Keep studying to unlock all badges</div>
          </div>
        </div>
      </div>

      <div className="card card-body mb-3">
        <h2 className="h6 mb-3">Achievement Badges</h2>
        <div className="row g-3">
          {badges.map((b) => {
            const pct = Math.min(Math.round((b.progress / b.target) * 100), 100);
            return (
              <div key={b.id} className="col-12 col-md-6 col-xl-4">
                <div className={`border rounded p-3 h-100 ${b.earned ? 'border-success bg-success-subtle bg-opacity-10' : ''}`}>
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="fw-medium small">{b.earned ? '🏆 ' : '🔒 '}{b.title}</span>
                    <span className={`badge bg-${b.earned ? 'success' : 'secondary'}-subtle text-${b.earned ? 'success' : 'secondary'}-emphasis`}>
                      {b.earned ? 'Earned' : `${b.progress}/${b.target}`}
                    </span>
                  </div>
                  <div className="small text-secondary mb-2">{b.description}</div>
                  <div className="progress" style={{ height: 5 }}>
                    <div className="progress-bar" style={{ width: `${pct}%`, background: b.earned ? '#198754' : '#64748B' }} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="card card-body">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h2 className="h6 mb-0">Personal Study Goals &amp; Milestones</h2>
          <button className="btn btn-primary btn-sm" onClick={() => setForm({ title: '', period: 'milestone', targetValue: 5, currentValue: 0, dueDate: '' })}>
            + Add Milestone
          </button>
        </div>

        {form && (
          <form className="border rounded p-3 mb-3" onSubmit={saveGoal} noValidate>
            <div className="row g-2">
              <div className="col-md-5">
                <label className="form-label small mb-1">Goal title *</label>
                <input className="form-control form-control-sm" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} autoFocus />
              </div>
              <div className="col-md-2">
                <label className="form-label small mb-1">Period</label>
                <select className="form-select form-select-sm" value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })}>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="milestone">Milestone</option>
                </select>
              </div>
              <div className="col-md-2">
                <label className="form-label small mb-1">Target</label>
                <input type="number" min={1} className="form-control form-control-sm" value={form.targetValue} onChange={(e) => setForm({ ...form, targetValue: Number(e.target.value) })} />
              </div>
              <div className="col-md-3">
                <label className="form-label small mb-1">Target date</label>
                <input type="date" className="form-control form-control-sm" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
              </div>
            </div>
            <div className="mt-2 d-flex gap-2">
              <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Save Goal'}</button>
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setForm(null)}>Cancel</button>
            </div>
          </form>
        )}

        {goals.length === 0 ? (
          <p className="small text-secondary mb-0">No personal milestones added yet.</p>
        ) : (
          <div className="d-grid gap-2">
            {goals.map((g) => {
              const pct = Math.min(Math.round(((g.currentValue || 0) / (g.targetValue || 1)) * 100), 100);
              return (
                <div key={g._id} className="border rounded p-3">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <div>
                      <span className={`fw-medium small ${g.completed ? 'text-decoration-line-through text-secondary' : ''}`}>{g.title}</span>
                      <span className="pill ms-2 text-capitalize">{g.period}</span>
                    </div>
                    <span className="small text-secondary">{g.currentValue}/{g.targetValue} ({pct}%)</span>
                  </div>
                  <div className="progress mb-2" style={{ height: 6 }}>
                    <div className="progress-bar" style={{ width: `${pct}%`, background: '#14B8A6' }} />
                  </div>
                  <div className="d-flex gap-2">
                    <button className="btn btn-outline-secondary btn-sm py-0 px-2" onClick={() => incrementGoal(g, -1)}>-</button>
                    <button className="btn btn-outline-success btn-sm py-0 px-2" onClick={() => incrementGoal(g, 1)}>+1 Progress</button>
                    <button className="btn btn-outline-danger btn-sm py-0 px-2 ms-auto" onClick={() => deleteGoal(g)}>Delete</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
