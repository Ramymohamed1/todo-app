import { useEffect, useState, type FormEvent } from 'react';
import type { Project, Todo, TodoInput, TodoPriority, TodoStatus } from '../types';
import { CloseIcon } from './icons';

interface TodoFormProps {
  open: boolean;
  todo: Todo | null;
  projects: Project[];
  defaultProjectId: string | null;
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (input: TodoInput) => Promise<void>;
}

export function TodoForm({
  open,
  todo,
  projects,
  defaultProjectId,
  saving,
  error,
  onClose,
  onSubmit,
}: TodoFormProps) {
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [projectId, setProjectId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<TodoPriority>('medium');
  const [status, setStatus] = useState<TodoStatus>('todo');
  const [tags, setTags] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle(todo?.title ?? '');
    setNotes(todo?.notes ?? '');
    setProjectId(todo?.project?.id ?? defaultProjectId ?? '');
    setDueDate(todo?.dueDate ? todo.dueDate.slice(0, 10) : '');
    setPriority(todo?.priority ?? 'medium');
    setStatus(todo?.status ?? 'todo');
    setTags(todo?.tags.join(', ') ?? '');
    setLocalError(null);
  }, [open, todo, defaultProjectId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setLocalError('Give the task a title.');
      return;
    }

    const input: TodoInput = {
      title: title.trim(),
      notes: notes.trim(),
      priority,
      status,
      dueDate: dueDate || null,
      projectId: projectId || null,
      tags: tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
    };

    try {
      await onSubmit(input);
    } catch {
      // The parent shows the API message through the error prop.
    }
  };

  return (
    <div className="modal-overlay" role="presentation" onMouseDown={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="todo-form-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <h2 id="todo-form-title">{todo ? 'Edit task' : 'New task'}</h2>
          <button className="icon-button" aria-label="Close" onClick={onClose}>
            <CloseIcon />
          </button>
        </header>

        <form className="modal-body" onSubmit={handleSubmit}>
          <label className="field">
            <span>Title</span>
            <input
              autoFocus
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="What needs to happen?"
              maxLength={200}
            />
          </label>

          <label className="field">
            <span>Notes</span>
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={3}
              placeholder="Optional details, links, next steps"
              maxLength={4000}
            />
          </label>

          <div className="field-row">
            <label className="field">
              <span>Project</span>
              <select value={projectId} onChange={(event) => setProjectId(event.target.value)}>
                <option value="">No project</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Due date</span>
              <input
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
              />
            </label>
          </div>

          <div className="field-row">
            <label className="field">
              <span>Priority</span>
              <select
                value={priority}
                onChange={(event) => setPriority(event.target.value as TodoPriority)}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </label>

            <label className="field">
              <span>Status</span>
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value as TodoStatus)}
              >
                <option value="todo">To do</option>
                <option value="in_progress">In progress</option>
                <option value="done">Done</option>
              </select>
            </label>
          </div>

          <label className="field">
            <span>Tags</span>
            <input
              value={tags}
              onChange={(event) => setTags(event.target.value)}
              placeholder="api, review, admin"
              maxLength={200}
            />
            <small>Comma separated. Up to eight tags.</small>
          </label>

          {(localError || error) && <p className="form-error">{localError ?? error}</p>}

          <footer className="modal-foot">
            <button type="button" className="button button-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="button" disabled={saving}>
              {saving ? 'Saving' : todo ? 'Save changes' : 'Add task'}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
