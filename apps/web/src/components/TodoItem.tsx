import type { Todo } from '../types';
import { describeDue, PRIORITY_LABEL } from '../lib/dates';
import { CalendarIcon, PencilIcon, TrashIcon } from './icons';

interface TodoItemProps {
  todo: Todo;
  onToggle: (todo: Todo) => void;
  onEdit: (todo: Todo) => void;
  onDelete: (todo: Todo) => void;
}

export function TodoItem({ todo, onToggle, onEdit, onDelete }: TodoItemProps) {
  const done = todo.status === 'done';
  const due = describeDue(todo.dueDate, done);

  return (
    <li className={`todo-item${done ? ' is-done' : ''}`}>
      <button
        className="checkbox"
        role="checkbox"
        aria-checked={done}
        aria-label={done ? `Mark ${todo.title} as not done` : `Mark ${todo.title} as done`}
        onClick={() => onToggle(todo)}
      >
        {done && (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="m5 12.5 4.5 4.5L19 7"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </button>

      <div className="todo-body" onClick={() => onEdit(todo)} role="presentation">
        <div className="todo-title-row">
          <span className="todo-title">{todo.title}</span>
          {todo.status === 'in_progress' && <span className="pill pill-progress">In progress</span>}
          <span className={`pill pill-priority-${todo.priority}`}>
            {PRIORITY_LABEL[todo.priority]}
          </span>
        </div>

        {todo.notes && <p className="todo-notes">{todo.notes}</p>}

        <div className="todo-meta">
          {todo.project && (
            <span className="project-tag">
              <span className="project-dot" style={{ background: todo.project.color }} />
              {todo.project.name}
            </span>
          )}
          <span className={`due due-${due.tone}`}>
            <CalendarIcon />
            {due.label}
          </span>
          {todo.tags.map((tag) => (
            <span key={tag} className="tag">
              {tag}
            </span>
          ))}
        </div>
      </div>

      <div className="todo-actions">
        <button className="icon-button" aria-label={`Edit ${todo.title}`} onClick={() => onEdit(todo)}>
          <PencilIcon />
        </button>
        <button
          className="icon-button icon-danger"
          aria-label={`Delete ${todo.title}`}
          onClick={() => onDelete(todo)}
        >
          <TrashIcon />
        </button>
      </div>
    </li>
  );
}
