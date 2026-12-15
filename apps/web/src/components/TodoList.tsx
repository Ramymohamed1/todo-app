import type { Todo } from '../types';
import { TodoItem } from './TodoItem';

interface TodoListProps {
  todos: Todo[];
  loading: boolean;
  onToggle: (todo: Todo) => void;
  onEdit: (todo: Todo) => void;
  onDelete: (todo: Todo) => void;
  onCreate: () => void;
  hasFilters: boolean;
  onClearFilters: () => void;
}

export function TodoList({
  todos,
  loading,
  onToggle,
  onEdit,
  onDelete,
  onCreate,
  hasFilters,
  onClearFilters,
}: TodoListProps) {
  if (loading && todos.length === 0) {
    return (
      <ul className="todo-list" aria-busy="true">
        {[0, 1, 2, 3].map((row) => (
          <li key={row} className="todo-skeleton">
            <span className="skeleton-check" />
            <span className="skeleton-lines">
              <span />
              <span />
            </span>
          </li>
        ))}
      </ul>
    );
  }

  if (todos.length === 0) {
    return (
      <div className="empty-state">
        <h2>{hasFilters ? 'Nothing matches those filters' : 'No tasks here yet'}</h2>
        <p>
          {hasFilters
            ? 'Try a different status, priority or search term.'
            : 'Add the first task and it will show up here.'}
        </p>
        {hasFilters ? (
          <button className="button button-ghost" onClick={onClearFilters}>
            Clear filters
          </button>
        ) : (
          <button className="button" onClick={onCreate}>
            Add a task
          </button>
        )}
      </div>
    );
  }

  return (
    <ul className={`todo-list${loading ? ' is-refreshing' : ''}`}>
      {todos.map((todo) => (
        <TodoItem
          key={todo.id}
          todo={todo}
          onToggle={onToggle}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </ul>
  );
}
