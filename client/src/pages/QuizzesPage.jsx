import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../services/api';
import { useFeedback } from '../components/Feedback.jsx';
import { downloadCsv, downloadPdfReport } from '../utils/exportReport.js';

export default function QuizzesPage() {
  const { toast } = useFeedback();
  const [quizzes, setQuizzes] = useState([]);
  const [history, setHistory] = useState({ attempts: [], avgPercentage: 0 });
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('available'); // available | history

  // Active quiz taking state
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [startedAt, setStartedAt] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Review state
  const [review, setReview] = useState(null);
  const autoSubmittedRef = useRef(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [qRes, hRes] = await Promise.all([
        api.get('/quizzes'),
        api.get('/quizzes/attempts/my'),
      ]);
      setQuizzes(qRes.data);
      setHistory(hRes.data);
    } catch {
      toast('Could not load quizzes.', 'danger');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const submitQuiz = useCallback(async (isAuto = false) => {
    if (!activeQuiz || submitting) return;
    setSubmitting(true);
    try {
      const totalSec = (activeQuiz.durationMinutes || 10) * 60;
      const payload = {
        startedAt,
        timeTakenSeconds: Math.max(1, totalSec - secondsLeft),
        autoSubmitted: isAuto,
        answers: activeQuiz.questions.map((_, idx) => ({
          questionIndex: idx,
          selectedIndex: answers[idx] !== undefined ? answers[idx] : -1,
        })),
      };
      const res = await api.post(`/quizzes/${activeQuiz._id}/submit`, payload);
      toast(res.data.message);
      const attemptId = res.data.attemptId;
      setActiveQuiz(null);
      await loadData();
      if (res.data.showResultsImmediately && attemptId) {
        const revRes = await api.get(`/quizzes/attempts/${attemptId}`);
        setReview(revRes.data);
      }
    } catch (err) {
      toast(err.response?.data?.message || 'Could not submit quiz.', 'danger');
    } finally {
      setSubmitting(false);
    }
  }, [activeQuiz, submitting, startedAt, secondsLeft, answers, loadData, toast]);

  useEffect(() => {
    if (!activeQuiz) return undefined;
    const id = setInterval(() => {
      setSecondsLeft((prev) => Math.max(prev - 1, 0));
    }, 1000);
    return () => clearInterval(id);
  }, [activeQuiz]);

  useEffect(() => {
    if (activeQuiz && secondsLeft === 0 && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      toast('Time expired! Submitting your quiz automatically.');
      submitQuiz(true);
    }
  }, [activeQuiz, secondsLeft, submitQuiz, toast]);

  async function startQuiz(quizId) {
    try {
      const res = await api.get(`/quizzes/${quizId}`);
      autoSubmittedRef.current = false;
      setActiveQuiz(res.data);
      setQIndex(0);
      setAnswers({});
      setStartedAt(new Date().toISOString());
      setSecondsLeft((res.data.durationMinutes || 10) * 60);
      setReview(null);
    } catch (err) {
      toast(err.response?.data?.message || 'Cannot start this quiz right now.', 'danger');
    }
  }

  async function openReview(attemptId) {
    try {
      const res = await api.get(`/quizzes/attempts/${attemptId}`);
      setReview(res.data);
    } catch (err) {
      toast(err.response?.data?.message || 'Could not load quiz review.', 'danger');
    }
  }

  function exportQuizResultsPdf() {
    downloadPdfReport({
      filename: 'studydesk-quiz-results.pdf',
      title: 'StudyDesk Quiz Results',
      subtitle: `Attempts: ${history.attempts.length} | Average Score: ${history.avgPercentage}%`,
      sections: [
        {
          heading: 'Quiz History',
          lines: history.attempts.map((a, i) => `${i + 1}. ${a.quiz?.title || 'Quiz'} (${a.quiz?.subject?.name || 'General'}) — Score: ${a.score}/${a.totalMarks} (${a.percentage}%) on ${new Date(a.submittedAt).toLocaleDateString('en-IN')}`),
        },
      ],
    });
  }

  function exportQuizResultsCsv() {
    downloadCsv(
      'studydesk-quiz-results.csv',
      ['Quiz', 'Subject', 'Score', 'Total Marks', 'Percentage', 'Submitted At'],
      history.attempts.map((a) => [
        a.quiz?.title || 'Quiz',
        a.quiz?.subject?.name || '',
        a.score,
        a.totalMarks,
        `${a.percentage}%`,
        new Date(a.submittedAt).toLocaleString('en-IN'),
      ])
    );
  }

  if (activeQuiz) {
    const q = activeQuiz.questions[qIndex];
    const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
    const ss = String(secondsLeft % 60).padStart(2, '0');
    const answeredCount = Object.keys(answers).length;

    return (
      <div className="card card-body">
        <div className="d-flex flex-wrap justify-content-between align-items-center border-bottom pb-3 mb-3 gap-2">
          <div>
            <h2 className="h5 mb-0">{activeQuiz.title}</h2>
            <small className="text-secondary">{activeQuiz.subject?.name} · Question {qIndex + 1} of {activeQuiz.questions.length}</small>
          </div>
          <div className="d-flex align-items-center gap-2">
            <span className={`badge ${secondsLeft < 60 ? 'bg-danger' : 'bg-primary'}`}>Time Left: {mm}:{ss}</span>
            <span className="pill">{answeredCount}/{activeQuiz.questions.length} answered</span>
          </div>
        </div>

        <div className="mb-3">
          <div className="fw-medium mb-3">{qIndex + 1}. {q.questionText} <span className="text-secondary small">({q.marks} mark{q.marks > 1 ? 's' : ''})</span></div>
          <div className="d-grid gap-2">
            {q.options.map((opt, idx) => (
              <label key={idx} className={`border rounded p-3 d-flex align-items-center gap-2 ${answers[qIndex] === idx ? 'border-primary bg-primary-subtle' : ''}`} style={{ cursor: 'pointer' }}>
                <input
                  type="radio"
                  name={`q-${qIndex}`}
                  checked={answers[qIndex] === idx}
                  onChange={() => setAnswers((prev) => ({ ...prev, [qIndex]: idx }))}
                />
                <span>{opt}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="d-flex flex-wrap gap-1 mb-3">
          {activeQuiz.questions.map((_, idx) => (
            <button
              key={idx}
              type="button"
              className={`btn btn-sm ${idx === qIndex ? 'btn-primary' : answers[idx] !== undefined ? 'btn-success' : 'btn-outline-secondary'}`}
              onClick={() => setQIndex(idx)}
            >
              {idx + 1}
            </button>
          ))}
        </div>

        <div className="d-flex justify-content-between border-top pt-3">
          <button className="btn btn-outline-secondary btn-sm" disabled={qIndex === 0} onClick={() => setQIndex((i) => i - 1)}>
            ← Previous
          </button>
          <div className="d-flex gap-2">
            {qIndex < activeQuiz.questions.length - 1 ? (
              <button className="btn btn-primary btn-sm" onClick={() => setQIndex((i) => i + 1)}>Next →</button>
            ) : (
              <button className="btn btn-success btn-sm" disabled={submitting} onClick={() => submitQuiz(false)}>
                {submitting ? 'Submitting…' : 'Submit Quiz'}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (loading) return <div className="skeleton" />;

  return (
    <div>
      <div className="row g-3 mb-3">
        <div className="col-6 col-md-4">
          <div className="card card-body">
            <div className="small text-secondary">Available Quizzes</div>
            <div className="fs-3 fw-semibold">{quizzes.length}</div>
          </div>
        </div>
        <div className="col-6 col-md-4">
          <div className="card card-body">
            <div className="small text-secondary">Attempts Completed</div>
            <div className="fs-3 fw-semibold">{history.attempts.length}</div>
          </div>
        </div>
        <div className="col-12 col-md-4">
          <div className="card card-body">
            <div className="small text-secondary">Average Quiz Score</div>
            <div className="fs-3 fw-semibold">{history.avgPercentage}%</div>
          </div>
        </div>
      </div>

      <div className="d-flex flex-wrap gap-2 mb-3 align-items-center">
        <div className="btn-group btn-group-sm">
          <button className={`btn ${tab === 'available' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setTab('available')}>
            Available Quizzes ({quizzes.length})
          </button>
          <button className={`btn ${tab === 'history' ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setTab('history')}>
            Quiz History ({history.attempts.length})
          </button>
        </div>
        {history.attempts.length > 0 && (
          <div className="ms-auto d-flex gap-2">
            <button className="btn btn-outline-secondary btn-sm" onClick={exportQuizResultsCsv}>Export CSV</button>
            <button className="btn btn-outline-secondary btn-sm" onClick={exportQuizResultsPdf}>Download PDF</button>
          </div>
        )}
      </div>

      {tab === 'available' ? (
        quizzes.length === 0 ? (
          <div className="empty">
            <div className="empty-ic">?</div>
            <h2 className="h6 mb-1">No quizzes available right now</h2>
            <p className="small text-secondary mb-0">Quizzes published by your administrator will appear here.</p>
          </div>
        ) : (
          <div className="row g-3">
            {quizzes.map((q) => (
              <div key={q._id} className="col-12 col-lg-6">
                <div className="card card-body h-100">
                  <div className="d-flex justify-content-between align-items-start gap-2 mb-1">
                    <div>
                      <h2 className="h6 mb-0">{q.title}</h2>
                      <div className="small text-secondary">{q.subject?.name} · {q.questionCount} questions · {q.durationMinutes} min · {q.totalMarks} marks</div>
                    </div>
                    {q.bestScore !== null && <span className="pill">Best: {q.bestScore}%</span>}
                  </div>
                  {q.description && <p className="small text-secondary mb-2">{q.description}</p>}
                  <div className="d-flex gap-2 mt-auto pt-2">
                    <button className="btn btn-primary btn-sm" onClick={() => startQuiz(q._id)}>
                      {q.attemptCount > 0 ? 'Retake Quiz' : 'Start Quiz'}
                    </button>
                    {q.latestAttemptId && (
                      <button className="btn btn-outline-secondary btn-sm" onClick={() => openReview(q.latestAttemptId)}>
                        Review Last Attempt
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : history.attempts.length === 0 ? (
        <div className="empty">
          <div className="empty-ic">📊</div>
          <h2 className="h6 mb-1">No quiz attempts yet</h2>
          <p className="small text-secondary mb-0">Start a quiz to track your score and review answers.</p>
        </div>
      ) : (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr className="small text-secondary">
                  <th>Quiz</th>
                  <th>Subject</th>
                  <th>Score</th>
                  <th>Submitted</th>
                  <th className="text-end">Review</th>
                </tr>
              </thead>
              <tbody>
                {history.attempts.map((a) => (
                  <tr key={a._id}>
                    <td className="fw-medium">{a.quiz?.title || 'Quiz'}</td>
                    <td className="small text-secondary">{a.quiz?.subject?.name || '—'}</td>
                    <td>
                      {a.quiz?.showResultsImmediately !== false ? (
                        <span className={`badge bg-${a.percentage >= 60 ? 'success' : 'warning'}-subtle text-${a.percentage >= 60 ? 'success' : 'warning'}-emphasis`}>
                          {a.score}/{a.totalMarks} ({a.percentage}%)
                        </span>
                      ) : (
                        <span className="pill">Pending Release</span>
                      )}
                    </td>
                    <td className="small text-secondary">{new Date(a.submittedAt).toLocaleString('en-IN')}</td>
                    <td className="text-end">
                      <button className="btn btn-outline-secondary btn-sm" onClick={() => openReview(a._id)}>View</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {review && (
        <div className="modal-back" onClick={() => setReview(null)}>
          <div className="card card-body" style={{ maxWidth: 660, width: '100%', maxHeight: '85vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-start mb-3">
              <div>
                <h2 className="h5 mb-0">{review.quiz?.title}</h2>
                <div className="small text-secondary">
                  {review.canReview
                    ? `Score: ${review.score}/${review.totalMarks} (${review.percentage}%)`
                    : 'Immediate answer review is disabled for this quiz.'}
                </div>
              </div>
              <button type="button" className="btn-close btn-sm" onClick={() => setReview(null)} />
            </div>
            {review.canReview && review.quiz?.questions?.map((q, idx) => {
              const ans = review.answers?.find((a) => a.questionIndex === idx);
              const selected = ans ? ans.selectedIndex : -1;
              const isCorrect = selected === q.correctOptionIndex;
              return (
                <div key={idx} className={`border rounded p-3 mb-2 ${isCorrect ? 'border-success-subtle' : 'border-danger-subtle'}`}>
                  <div className="small fw-medium mb-2">{idx + 1}. {q.questionText}</div>
                  {q.options.map((opt, oIdx) => {
                    const isSel = selected === oIdx;
                    const isAns = q.correctOptionIndex === oIdx;
                    return (
                      <div key={oIdx} className={`small px-2 py-1 rounded ${isAns ? 'bg-success-subtle text-success-emphasis fw-medium' : isSel ? 'bg-danger-subtle text-danger-emphasis' : ''}`}>
                        {opt} {isAns ? '✓ Correct' : isSel ? '✗ Your answer' : ''}
                      </div>
                    );
                  })}
                </div>
              );
            })}
            <div className="text-end mt-2">
              <button className="btn btn-primary btn-sm" onClick={() => setReview(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
