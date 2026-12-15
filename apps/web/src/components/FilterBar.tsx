import type { TodoFilters, TodoPriority, TodoStatus } from '../types';
import { SearchIcon, SortIcon } from './icons';

interface FilterBarProps {
  filters: TodoFilters;
  counts: Record<'all' | TodoStatus, number> | null;
  search: string;
  onSearchChange: (value: string) => void;
  onChange: (patch: Partial<TodoFilters>) => void;
  onClear: () => void;
}

const STATUS_OPTIONS: { value: 'all' | TodoStatus; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'todo', label: 'To do' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'done', label: 'Done' },
];

const PRIORITY_OPTIONS: { value: 'all' | TodoPriority; label: string }[] = [
  { value: 'all', label: 'Any priority' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

const SORT_OPTIONS = [
  { value: 'dueDate:asc', label: 'Due date' },
  { value: 'priority:desc', label: 'Priority' },
  { value: 'createdAt:desc', label: 'Newest' },
  { value: 'title:asc', label: 'Title' },
];

export function FilterBar({
  filters,
  counts,
  search,
  onSearchChange,
  onChange,
  onClear,
}: FilterBarProps) {
  const sortValue = `${filters.sort}:${filters.order}`;
  const hasFilters =
    filters.status !== 'all' ||
    filters.priority !== 'all' ||
    filters.due !== 'all' ||
    filters.q !== '' ||
    filters.sort !== 'dueDate' ||
    filters.order !== 'asc';

  return (
    <div className="filter-bar">
      <div className="search-field">
        <SearchIcon />
        <input
          type="search"
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search tasks and notes"
          aria-label="Search tasks"
        />
      </div>

      <div className="status-tabs" role="tablist" aria-label="Filter by status">
        {STATUS_OPTIONS.map((option) => (
          <button
            key={option.value}
            role="tab"
            aria-selected={filters.status === option.value}
            className={`status-tab${filters.status === option.value ? ' is-active' : ''}`}
            onClick={() => onChange({ status: option.value })}
          >
            {option.label}
            {counts && <span className="status-tab-count">{counts[option.value]}</span>}
          </button>
        ))}
      </div>

      <div className="filter-selects">
        <label className="select-field">
          <span className="visually-hidden">Priority</span>
          <select
            value={filters.priority}
            onChange={(event) =>
              onChange({ priority: event.target.value as TodoFilters['priority'] })
            }
          >
            {PRIORITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="select-field">
          <span className="visually-hidden">Sort by</span>
          <SortIcon className="select-icon" />
          <select
            value={sortValue}
            onChange={(event) => {
              const [sort, order] = event.target.value.split(':');
              onChange({ sort: sort as TodoFilters['sort'], order: order as TodoFilters['order'] });
            }}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        {hasFilters && (
          <button className="button button-ghost button-small" onClick={onClear}>
            Reset
          </button>
        )}
      </div>
    </div>
  );
}
