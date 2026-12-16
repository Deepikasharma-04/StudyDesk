import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useFeedback } from '../components/Feedback.jsx';
import { Badge } from '../components/ResourcePage.jsx';
import { downloadCsv, downloadPdfReport } from '../utils/exportReport.js';

const CATEGORIES = ['General', 'Assignment', 'Revision', 'Reading', 'Lab', 'Exam'];
const EMPTY_TASK = {
  title: '',
  description: '',
  dueDate: '',
  reminderAt: '',
  priority: 'Medium',
  category: 'General',
  subject: '',
  completed: false,
};

export default function Tasks() {
  const { state, save, remove } = useApp();
  const { toast, confirm } = useFeedback();
  const [sp, setSp] = useSearchParams();
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [viewTab, setViewTab] = useState('all'); // all | upcoming | overdue | completed
  const [priorityFilter, setPriorityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');

  const q = sp.get('q') || '';
  const today = new Date().toISOString().slice(0, 10);
  const weekEnd = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  const tasks = state.tasks || [];

  const counts = useMemo(() => {
    const completed = tasks.filter((t) => t.completed).length;
    const overdue = tasks.filter((t) => !t.completed && t.dueDate && t.dueDate.slice(0, 10) < today).length;
    const upcoming = tasks.filter((t) => !t.completed && t.dueDate && t.dueDate.slice(0, 10) >= today && t.dueDate.slice(0, 10) <= weekEnd).length;
    return { total: tasks.length, pending: tasks.length - completed, completed, overdue, upcoming };
  }, [tasks, today, weekEnd]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (!needle) return true;
        return `${t.title} ${t.description || ''} ${t.category || ''} ${t.subject?.name || ''}`.toLowerCase().includes(needle);
      })
      .filter((t) => {
        if (viewTab === 'completed') return t.completed;
        if (viewTab === 'overdue') return !t.completed && t.dueDate && t.dueDate.slice(0, 10) < today;
        if (viewTab === 'upcoming') return !t.completed && t.dueDate && t.dueDate.slice(0, 10) >= today;
        return true;
      })
      .filter((t) => (!priorityFilter || t.priority === priorityFilter))
      .filter((t) => (!categoryFilter || (t.category || 'General') === categoryFilter))
      .filter((t) => (!subjectFilter || (t.subject?._id || t.subject) === subjectFilter));
  }, [tasks, q, viewTab, priorityFilter, categoryFilter, subjectFilter, today]);

  function openForm(task = null) {
    if (!task) {
      setForm({ ...EMPTY_TASK });
      return;
    }
    setForm({
      _id: task._id,
      title: task.title || '',
      description: task.description || '',
      dueDate: task.dueDate ? task.dueDate.slice(0, 10) : '',
      reminderAt: task.reminderAt ? task.reminderAt.slice(0, 16) : '',
      priority: task.priority || 'Medium',
      category: task.category || 'General',
      subject: task.subject?._id || task.subject || '',
      completed: Boolean(task.completed),
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.title.trim()) return toast('Task title is required.', 'danger');
    setBusy(true);
    try {
      await save('tasks', {
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
        dueDate: form.dueDate || null,
        reminderAt: form.reminderAt || null,
        subject: form.subject || null,
      });
      setForm(null);
      toast('Task saved.');
    } catch (err) {
      toast(err.response?.data?.message || 'Could not save task.', 'danger');
    } finally {
      setBusy(false);
    }
  }

  async function toggleDone(t) {
    try {
      await save('tasks', {
        ...t,
        subject: t.subject?._id || t.subject || null,
        completed: !t.completed,
      });
      toast(t.completed ? 'Task reopened.' : 'Task completed!');
    } catch {
      toast('Could not update task.', 'danger');
    }
  }

  async function handleDelete(t) {
    if (!(await confirm(`Delete task "${t.title}"?`))) return;
    try {
      await remove('tasks', t._id);
      toast('Task deleted.');
    } catch {
      toast('Could not delete task.', 'danger');
    }
  }

  function exportTasksPdf() {
    downloadPdfReport({
      filename: 'studydesk-tasks-summary.pdf',
      title: 'StudyDesk Task Summary',
      subtitle: `Total: ${counts.total} | Completed: ${counts.completed} | Pending: ${counts.pending} | Overdue: ${counts.overdue}`,
      sections: [
        {
          heading: 'Tasks',
          lines: visible.map((t, i) => `${i + 1}. [${t.completed ? 'DONE' : 'OPEN'}] ${t.title} (${t.priority}, ${t.category || 'General'}${t.dueDate ? `, Due ${t.dueDate.slice(0, 10)}` : ''})`),
        },
      ],
    });
  }

  function exportTasksCsv() {
    downloadCsv(
      'studydesk-tasks.csv',
      ['Title', 'Status', 'Priority', 'Category', 'Subject', 'Due Date', 'Reminder'],
      visible.map((t) => [
        t.title,
        t.completed ? 'Completed' : 'Pending',
        t.priority,
        t.category || 'General',
        t.subject?.name || '',
        t.dueDate ? t.dueDate.slice(0, 10) : '',
        t.reminderAt ? t.reminderAt.slice(0, 16).replace('T', ' ') : '',
      ])
    );
  }

  if (state.loading) return <div className="skeleton" />;

  return (
    <div>
      <div className="d-flex flex-wrap gap-2 mb-3 align-items-center">
        <div className="btn-group btn-group-sm">
          {[
            ['all', `All (${counts.total})`],
            ['upcoming', `Upcoming (${counts.upcoming})`],
            ['overdue', `Overdue (${counts.overdue})`],
            ['completed', `Completed (${counts.completed})`],
          ].map(([k, label]) => (
            <button key={k} type="button" className={`btn ${viewTab === k ? 'btn-primary' : 'btn-outline-secondary'}`} onClick={() => setViewTab(k)}>
              {label}
            </button>
          ))}
        </div>

        <input
          type="search"
          className="form-control form-control-sm"
          style={{ maxWidth: 200 }}
          placeholder="Search tasks..."
          value={q}
          onChange={(e) => setSp((p) => { e.target.value ? p.set('q', e.target.value) : p.delete('q'); return p; })}
        />

        <select className="form-select form-select-sm w-auto" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
          <option value="">All priorities</option>
          <option>High</option>
          <option>Medium</option>
          <option>Low</option>
        </select>

        <select className="form-select form-select-sm w-auto" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>

        <select className="form-select form-select-sm w-auto" value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)}>
          <option value="">All subjects</option>
          {(state.subjects || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
        </select>

        <div className="ms-auto d-flex gap-2">
          <button type="button" className="btn btn-outline-secondary btn-sm" onClick={exportTasksCsv}>Export CSV</button>
          <button type="button" className="btn btn-outline-secondary btn-sm" onClick={exportTasksPdf}>Export PDF</button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => openForm()}>+ Add Task</button>
        </div>
      </div>

      {form && (
        <form className="card card-body mb-3" onSubmit={handleSubmit} noValidate>
          <h2 className="h6 mb-3">{form._id ? 'Edit Task' : 'New Task'}</h2>
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label small mb-1">Task title *</label>
              <input className="form-control" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} autoFocus />
            </div>
            <div className="col-md-3">
              <label className="form-label small mb-1">Priority</label>
              <select className="form-select" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
                <option>Low</option>
                <option>Medium</option>
                <option>High</option>
              </select>
            </div>
            <div className="col-md-3">
              <label className="form-label small mb-1">Category</label>
              <select className="form-select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Subject (optional)</label>
              <select className="form-select" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
                <option value="">General</option>
                {(state.subjects || []).map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Due date</label>
              <input type="date" className="form-control" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
            </div>
            <div className="col-md-4">
              <label className="form-label small mb-1">Reminder date &amp; time</label>
              <input type="datetime-local" className="form-control" value={form.reminderAt} onChange={(e) => setForm({ ...form, reminderAt: e.target.value })} />
            </div>
            <div className="col-12">
              <label className="form-label small mb-1">Description / Notes</label>
              <textarea rows={2} className="form-control" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
          </div>
          <div className="mt-3 d-flex gap-2">
            <button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Saving…' : 'Save Task'}</button>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setForm(null)}>Cancel</button>
          </div>
        </form>
      )}

      {visible.length === 0 ? (
        <div className="empty">
          <div className="empty-ic">✓</div>
          <h2 className="h6 mb-1">No tasks match your filter</h2>
          <p className="small text-secondary mb-3">Create a task or switch tabs to see your task list.</p>
          <button className="btn btn-primary btn-sm" onClick={() => openForm()}>Add Task</button>
        </div>
      ) : (
        <div className="row g-3">
          {visible.map((t) => {
            const isOverdue = !t.completed && t.dueDate && t.dueDate.slice(0, 10) < today;
            return (
              <div key={t._id} className="col-12 col-lg-6">
                <div className={`card card-body h-100 ${isOverdue ? 'border-danger-subtle' : ''}`}>
                  <div className="d-flex justify-content-between align-items-start gap-2">
                    <div className="d-flex align-items-start gap-2">
                      <input type="checkbox" className="form-check-input mt-1" checked={Boolean(t.completed)} onChange={() => toggleDone(t)} />
                      <div>
                        <div className={`fw-medium ${t.completed ? 'text-decoration-line-through text-secondary' : ''}`}>{t.title}</div>
                        <div className="small text-secondary">
                          {t.category || 'General'}
                          {t.subject?.name ? ` · ${t.subject.name}` : ''}
                          {t.dueDate ? ` · Due ${t.dueDate.slice(0, 10)}` : ''}
                          {isOverdue && <span className="text-danger fw-semibold ms-1">Overdue</span>}
                        </div>
                      </div>
                    </div>
                    <div className="text-nowrap">
                      <Badge v={t.priority} />
                      <Badge v={t.completed ? 'Completed' : 'Pending'} />
                    </div>
                  </div>
                  {t.description && <p className="small text-secondary mt-2 mb-1">{t.description}</p>}
                  {t.reminderAt && (
                    <div className="small text-secondary mb-2">
                      Reminder: {new Date(t.reminderAt).toLocaleString('en-IN')}
                    </div>
                  )}
                  <div className="d-flex gap-2 mt-auto pt-2">
                    <button className="btn btn-outline-success btn-sm" onClick={() => toggleDone(t)}>
                      {t.completed ? 'Reopen' : 'Mark Done'}
                    </button>
                    <button className="btn btn-outline-secondary btn-sm" onClick={() => openForm(t)}>Edit</button>
                    <button className="btn btn-outline-danger btn-sm" onClick={() => handleDelete(t)}>Delete</button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
