import { useEffect, useState } from 'react';
import api from '../../services/api';
import { useFeedback } from '../../components/Feedback.jsx';

const emptyQuestion = () => ({ questionText: '', options: ['', '', '', ''], correctOptionIndex: 0, marks: 1 });
const emptyQuiz = () => ({
  title: '',
  description: '',
  subject: '',
  durationMinutes: 15,
  passMarks: 1,
  showResultsImmediately: true,
  isPublished: true,
  availableFrom: '',
  availableUntil: '',
  questions: [emptyQuestion()],
});

export default function AdminQuizzes() {
  const { toast, confirm } = useFeedback();
  const [quizzes, setQuizzes] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [attemptsModal, setAttemptsModal] = useState(null);

  async function loadAll() {
    setLoading(true);
    try {
      const [qRes, sRes] = await Promise.all([
        api.get('/admin/quizzes'),
        api.get('/admin/subjects'),
      ]);
      setQuizzes(qRes.data);
      setSubjects(sRes.data);
    } catch {
      toast('Could not load quizzes.', 'danger');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  function updateQuestion(idx, patch) {
    setForm((f) => ({
      ...f,
      questions: f.questions.map((q, i) => (i === idx ? { ...q, ...patch } : q)),
    }));
  }

  function updateOption(qIdx, oIdx, val) {
    setForm((f) => ({
      ...f,
      questions: f.questions.map((q, i) => {
        if (i !== qIdx) return q;
        const opts = q.options.map((o, j) => (j === oIdx ? val : o));
        return { ...q, options: opts };
      }),
    }));
  }

  async function saveQuiz(e) {
    e.preventDefault();
    if (!form.title.trim() || !form.subject) {
      return toast('Quiz title and subject are required.', 'danger');
    }
    setBusy(true);
    try {
      const payload = {
        ...form,
        title: form.title.trim(),
        availableFrom: form.availableFrom || null,
        availableUntil: form.availableUntil || null,
      };
      if (form._id) {
        await api.put(`/admin/quizzes/${form._id}`, payload);
        toast('Quiz updated.');
      } else {
        await api.post('/admin/quizzes', payload);
        toast('Quiz created.');
      }
      setForm(null);
      await loadAll();
    } catch (err) {
      toast(err.response?.data?.message || 'Could not save quiz.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function deleteQuiz(q) {
    if (!(await confirm(`Delete quiz "${q.title}" and all student attempts?`))) return;
    try {
      await api.delete(`/admin/quizzes/${q._id}`);
      setQuizzes((prev) => prev.filter((x) => x._id !== q._id));
      toast('Quiz deleted.');
    } catch {
      toast('Could not delete quiz.', 'danger');
    }
  }

  async function viewAttempts(quizId) {
    try {
      const res = await api.get(`/admin/quizzes/${quizId}/attempts`);
      setAttemptsModal(res.data);
    } catch {
      toast('Could not load attempts.', 'danger');
    }
  }

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <p className="small text-secondary mb-0">Create multiple-choice quizzes, configure availability, and analyze student scores.</p>
        <button className="btn btn-primary btn-sm" onClick={() => setForm(emptyQuiz())}>+ Create Quiz</button>
      </div>

      {form && (
        <form className="card card-body mb-3" onSubmit={saveQuiz} noValidate>
          <h2 className="h6 mb-3">{form._id ? 'Edit Quiz' : 'Create New Quiz'}</h2>
          <div className="row g-3 mb-3">
            <div className="col-md-5">
              <label className="form-label small mb-1">Quiz title *</label>
              <input className="form-control" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} autoFocus />
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Subject *</label>
              <select className="form-select" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
                <option value="">Select subject</option>
                {subjects.map((s) => <option key={s._id} value={s._id}>{s.name} ({s.code})</option>)}
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label small mb-1">Duration (minutes)</label>
              <input type="number" min={1} max={180} className="form-control" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: Number(e.target.value) })} />
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Available From (optional)</label>
              <input type="datetime-local" className="form-control" value={form.availableFrom} onChange={(e) => setForm({ ...form, availableFrom: e.target.value })} />
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Available Until (optional)</label>
              <input type="datetime-local" className="form-control" value={form.availableUntil} onChange={(e) => setForm({ ...form, availableUntil: e.target.value })} />
            </div>
            <div className="col-md-4 d-flex flex-column justify-content-end gap-1">
              <label className="form-check small">
                <input type="checkbox" className="form-check-input" checked={form.isPublished} onChange={(e) => setForm({ ...form, isPublished: e.target.checked })} />
                <span className="form-check-label">Published (visible to students)</span>
              </label>
              <label className="form-check small">
                <input type="checkbox" className="form-check-input" checked={form.showResultsImmediately} onChange={(e) => setForm({ ...form, showResultsImmediately: e.target.checked })} />
                <span className="form-check-label">Show score &amp; review immediately</span>
              </label>
            </div>
            <div className="col-12">
              <label className="form-label small mb-1">Description</label>
              <input className="form-control" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
          </div>

          <div className="border-top pt-3">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h3 className="h6 mb-0">Questions ({form.questions.length})</h3>
              <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => setForm({ ...form, questions: [...form.questions, emptyQuestion()] })}>
                + Add Question
              </button>
            </div>

            {form.questions.map((q, qIdx) => (
              <div key={qIdx} className="border rounded p-3 mb-2">
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <strong className="small">Question {qIdx + 1}</strong>
                  <div className="d-flex gap-2 align-items-center">
                    <label className="small text-secondary">Marks:</label>
                    <input type="number" min={1} className="form-control form-control-sm" style={{ width: 65 }} value={q.marks} onChange={(e) => updateQuestion(qIdx, { marks: Number(e.target.value) || 1 })} />
                    {form.questions.length > 1 && (
                      <button type="button" className="btn btn-outline-danger btn-sm py-0 px-2" onClick={() => setForm({ ...form, questions: form.questions.filter((_, i) => i !== qIdx) })}>
                        Remove
                      </button>
                    )}
                  </div>
                </div>
                <input
                  className="form-control form-control-sm mb-2"
                  placeholder="Enter question text *"
                  value={q.questionText}
                  onChange={(e) => updateQuestion(qIdx, { questionText: e.target.value })}
                />
                <div className="row g-2">
                  {q.options.map((opt, oIdx) => (
                    <div key={oIdx} className="col-md-6 d-flex align-items-center gap-2">
                      <input
                        type="radio"
                        name={`correct-${qIdx}`}
                        checked={q.correctOptionIndex === oIdx}
                        onChange={() => updateQuestion(qIdx, { correctOptionIndex: oIdx })}
                        title="Mark as correct answer"
                      />
                      <input
                        className="form-control form-control-sm"
                        placeholder={`Option ${oIdx + 1}`}
                        value={opt}
                        onChange={(e) => updateOption(qIdx, oIdx, e.target.value)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 d-flex gap-2">
            <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Save Quiz'}</button>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="skeleton" />
      ) : quizzes.length === 0 ? (
        <div className="empty">
          <div className="empty-ic">?</div>
          <h2 className="h6 mb-1">No quizzes created yet</h2>
          <p className="small text-secondary mb-3">Create an online MCQ quiz for your students.</p>
          <button className="btn btn-primary btn-sm" onClick={() => setForm(emptyQuiz())}>Create Quiz</button>
        </div>
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr className="small text-secondary">
                  <th>Quiz Title</th>
                  <th>Subject</th>
                  <th>Questions / Marks</th>
                  <th>Duration</th>
                  <th>Attempts &amp; Avg</th>
                  <th>Status</th>
                  <th className="text-end">Actions</th>
                </tr>
              </thead>
              <tbody>
                {quizzes.map((q) => (
                  <tr key={q._id}>
                    <td className="fw-medium">{q.title}</td>
                    <td className="small text-secondary">{q.subject?.name || '—'}</td>
                    <td className="small">{q.questions?.length || 0} Q · {q.totalMarks} marks</td>
                    <td className="small">{q.durationMinutes} min</td>
                    <td className="small">
                      <button className="btn btn-outline-primary btn-sm" onClick={() => viewAttempts(q._id)}>
                        {q.attemptCount || 0} attempts ({q.avgPercentage || 0}% avg)
                      </button>
                    </td>
                    <td>
                      <span className={`badge bg-${q.isPublished ? 'success' : 'secondary'}-subtle text-${q.isPublished ? 'success' : 'secondary'}-emphasis`}>
                        {q.isPublished ? 'Published' : 'Draft'}
                      </span>
                    </td>
                    <td className="text-end text-nowrap">
                      <button
                        className="btn btn-outline-secondary btn-sm me-1"
                        onClick={() => setForm({
                          _id: q._id,
                          title: q.title,
                          description: q.description || '',
                          subject: q.subject?._id || q.subject || '',
                          durationMinutes: q.durationMinutes,
                          passMarks: q.passMarks || 0,
                          showResultsImmediately: q.showResultsImmediately,
                          isPublished: q.isPublished,
                          availableFrom: q.availableFrom ? q.availableFrom.slice(0, 16) : '',
                          availableUntil: q.availableUntil ? q.availableUntil.slice(0, 16) : '',
                          questions: q.questions,
                        })}
                      >
                        Edit
                      </button>
                      <button className="btn btn-outline-danger btn-sm" onClick={() => deleteQuiz(q)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {attemptsModal && (
        <div className="modal-back" onClick={() => setAttemptsModal(null)}>
          <div className="card card-body" style={{ maxWidth: 640, width: '100%', maxHeight: '85vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-start mb-3">
              <div>
                <h2 className="h5 mb-0">Attempts: {attemptsModal.quiz.title}</h2>
                <div className="small text-secondary">
                  {attemptsModal.analytics.attemptCount} attempt(s) · Avg: {attemptsModal.analytics.avgPercentage}% · Highest: {attemptsModal.analytics.highestPercentage}%
                </div>
              </div>
              <button type="button" className="btn-close btn-sm" onClick={() => setAttemptsModal(null)} />
            </div>
            {attemptsModal.attempts.length === 0 ? (
              <p className="small text-secondary mb-0">No student attempts recorded yet.</p>
            ) : (
              <table className="table table-sm align-middle mb-0">
                <thead>
                  <tr className="small text-secondary">
                    <th>Student</th>
                    <th>Score</th>
                    <th>Time Taken</th>
                    <th>Submitted</th>
                  </tr>
                </thead>
                <tbody>
                  {attemptsModal.attempts.map((a) => (
                    <tr key={a._id} className="small">
                      <td>{a.student?.name} <span className="text-secondary">({a.student?.email})</span></td>
                      <td><strong>{a.score}/{a.totalMarks}</strong> ({a.percentage}%)</td>
                      <td>{Math.round((a.timeTakenSeconds || 0) / 60)}m {(a.timeTakenSeconds || 0) % 60}s</td>
                      <td className="text-secondary">{new Date(a.submittedAt).toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
