import { useCallback, useEffect, useState } from 'react';
import api from '../services/api';
import { useApp } from '../context/AppContext';
import { useFeedback } from '../components/Feedback.jsx';

const DEFAULT_PRESETS = { focus: 25, short: 5, long: 15 };

export default function FocusTimerPage() {
  const { state } = useApp();
  const { toast } = useFeedback();

  const [presets, setPresets] = useState(DEFAULT_PRESETS);
  const [mode, setMode] = useState('focus');
  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_PRESETS.focus * 60);
  const [running, setRunning] = useState(false);
  const [subject, setSubject] = useState('');
  const [notes, setNotes] = useState('');
  const [data, setData] = useState({ sessions: [], stats: { todayCount: 0, todayMinutes: 0, totalCount: 0, totalMinutes: 0, totalHours: 0 } });
  const [loading, setLoading] = useState(true);

  const loadFocus = useCallback(async () => {
    try {
      const res = await api.get('/focus');
      setData(res.data);
    } catch {
      toast('Could not load focus history.', 'danger');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadFocus();
  }, [loadFocus]);

  const logSession = useCallback(async (sessionType, durationMinutes) => {
    try {
      await api.post('/focus', {
        type: sessionType,
        durationMinutes,
        subject: subject || null,
        notes: notes.trim(),
      });
      await loadFocus();
      toast(sessionType === 'focus' ? `Logged ${durationMinutes}m focus session!` : 'Break completed!');
    } catch {
      toast('Could not save focus session.', 'danger');
    }
  }, [subject, notes, loadFocus, toast]);

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => {
      setSecondsLeft((prev) => Math.max(prev - 1, 0));
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (running && secondsLeft === 0) {
      setRunning(false);
      logSession(mode, presets[mode]);
    }
  }, [running, secondsLeft, mode, presets, logSession]);

  function switchMode(nextMode) {
    setRunning(false);
    setMode(nextMode);
    setSecondsLeft(presets[nextMode] * 60);
  }

  function updatePreset(key, value) {
    const mins = Math.min(Math.max(Number(value) || 1, 1), 180);
    setPresets((prev) => ({ ...prev, [key]: mins }));
    if (mode === key) {
      setRunning(false);
      setSecondsLeft(mins * 60);
    }
  }

  async function deleteSession(id) {
    try {
      await api.delete(`/focus/${id}`);
      setData((prev) => ({ ...prev, sessions: prev.sessions.filter((s) => s._id !== id) }));
      loadFocus();
      toast('Session removed.');
    } catch {
      toast('Could not remove session.', 'danger');
    }
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const totalSec = presets[mode] * 60;
  const pct = Math.round(((totalSec - secondsLeft) / totalSec) * 100);

  return (
    <div className="row g-3">
      <div className="col-lg-6">
        <div className="card card-body text-center h-100">
          <div className="d-flex justify-content-center gap-2 mb-3">
            {[
              ['focus', `Focus (${presets.focus}m)`],
              ['short', `Short Break (${presets.short}m)`],
              ['long', `Long Break (${presets.long}m)`],
            ].map(([k, label]) => (
              <button
                key={k}
                type="button"
                className={`btn btn-sm ${mode === k ? 'btn-primary' : 'btn-outline-secondary'}`}
                onClick={() => switchMode(k)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="display-2 fw-semibold my-3" style={{ letterSpacing: '.04em' }}>
            {mm}:{ss}
          </div>

          <div className="progress mb-4 mx-auto" style={{ height: 8, maxWidth: 320, width: '100%' }}>
            <div className="progress-bar" style={{ width: `${pct}%`, background: mode === 'focus' ? '#0F766E' : '#14B8A6' }} />
          </div>

          <div className="d-flex justify-content-center gap-2 mb-4">
            <button className="btn btn-primary px-4" onClick={() => setRunning((r) => !r)}>
              {running ? 'Pause' : 'Start'}
            </button>
            <button className="btn btn-outline-secondary" onClick={() => { setRunning(false); setSecondsLeft(presets[mode] * 60); }}>
              Reset
            </button>
            <button
              className="btn btn-outline-success"
              onClick={() => {
                setRunning(false);
                const elapsedMins = Math.max(1, Math.round((totalSec - secondsLeft) / 60) || presets[mode]);
                logSession(mode, elapsedMins);
                setSecondsLeft(presets[mode] * 60);
              }}
            >
              Log Now
            </button>
          </div>

          <div className="row g-2 text-start border-top pt-3">
            <div className="col-md-6">
              <label className="form-label small mb-1">Study Subject (optional)</label>
              <select className="form-select form-select-sm" value={subject} onChange={(e) => setSubject(e.target.value)}>
                <option value="">General Study</option>
                {(state.subjects || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </div>
            <div className="col-md-6">
              <label className="form-label small mb-1">Session Goal / Note</label>
              <input className="form-control form-control-sm" placeholder="e.g. Chapter 4 practice" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            <div className="col-4 mt-2">
              <label className="form-label small mb-1">Focus (min)</label>
              <input type="number" min={1} max={180} className="form-control form-control-sm" value={presets.focus} onChange={(e) => updatePreset('focus', e.target.value)} />
            </div>
            <div className="col-4 mt-2">
              <label className="form-label small mb-1">Short (min)</label>
              <input type="number" min={1} max={60} className="form-control form-control-sm" value={presets.short} onChange={(e) => updatePreset('short', e.target.value)} />
            </div>
            <div className="col-4 mt-2">
              <label className="form-label small mb-1">Long (min)</label>
              <input type="number" min={1} max={90} className="form-control form-control-sm" value={presets.long} onChange={(e) => updatePreset('long', e.target.value)} />
            </div>
          </div>
        </div>
      </div>

      <div className="col-lg-6">
        <div className="row g-3 mb-3">
          <div className="col-6">
            <div className="card card-body">
              <div className="small text-secondary">Today&rsquo;s Focus</div>
              <div className="fs-3 fw-semibold">{data.stats.todayMinutes}m</div>
              <div className="small text-secondary">{data.stats.todayCount} session(s) completed</div>
            </div>
          </div>
          <div className="col-6">
            <div className="card card-body">
              <div className="small text-secondary">Total Study Time</div>
              <div className="fs-3 fw-semibold">{data.stats.totalHours}h</div>
              <div className="small text-secondary">{data.stats.totalCount} focus sessions</div>
            </div>
          </div>
        </div>

        <div className="card card-body">
          <h2 className="h6 mb-2">Recent Focus History</h2>
          {loading ? (
            <div className="skeleton" />
          ) : data.sessions.length === 0 ? (
            <p className="small text-secondary mb-0">Complete or log a session to build your study history.</p>
          ) : (
            <div style={{ maxHeight: 340, overflowY: 'auto' }}>
              {data.sessions.slice(0, 20).map((s) => (
                <div key={s._id} className="border-top py-2 d-flex justify-content-between align-items-center small">
                  <div>
                    <span className="pill text-capitalize me-2">{s.type}</span>
                    <strong>{s.durationMinutes} min</strong>
                    {s.subject?.name && <span className="text-secondary ms-2">· {s.subject.name}</span>}
                    {s.notes && <div className="text-secondary">{s.notes}</div>}
                  </div>
                  <div className="d-flex align-items-center gap-2">
                    <span className="text-secondary">{new Date(s.completedAt).toLocaleDateString('en-IN')}</span>
                    <button className="btn btn-outline-danger btn-sm py-0 px-2" onClick={() => deleteSession(s._id)}>×</button>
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
