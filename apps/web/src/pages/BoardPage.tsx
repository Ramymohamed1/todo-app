import { useCallback, useEffect, useState } from 'react';
import * as projectApi from '../api/projects';
import * as statsApi from '../api/stats';
import * as todoApi from '../api/todos';
import { FilterBar } from '../components/FilterBar';
import { MenuIcon, PlusIcon } from '../components/icons';
import { Sidebar } from '../components/Sidebar';
import { StatsCards } from '../components/StatsCards';
import { TodoForm } from '../components/TodoForm';
import { TodoList } from '../components/TodoList';
import { useAuth } from '../context/AuthContext';
import type { Project, Stats, Todo, TodoFilters, TodoInput } from '../types';

const DEFAULT_FILTERS: TodoFilters = {
  status: 'all',
  priority: 'all',
  due: 'all',
  sort: 'dueDate',
  order: 'asc',
  q: '',
  projectId: null,
};

function messageOf(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

export function BoardPage() {
  const { user, signOut, resetData } = useAuth();
  const [todos, setTodos] = useState<Todo[]>([]);
  const [total, setTotal] = useState(0);
  const [projects, setProjects] = useState<Project[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [filters, setFilters] = useState<TodoFilters>(DEFAULT_FILTERS);
  const [search, setSearch] = useState('');
  const [listLoading, setListLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Todo | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadSideData = useCallback(async () => {
    try {
      const [projectResponse, statsResponse] = await Promise.all([
        projectApi.listProjects(),
        statsApi.getStats(),
      ]);
      setProjects(projectResponse.projects);
      setStats(statsResponse.stats);
    } catch (loadError) {
      setError(messageOf(loadError, 'Could not load your projects.'));
    }
  }, []);

  useEffect(() => {
    void loadSideData();
  }, [loadSideData]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setFilters((current) =>
        current.q === search.trim() ? current : { ...current, q: search.trim() },
      );
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    let active = true;
    setListLoading(true);

    todoApi
      .listTodos(filters)
      .then((response) => {
        if (!active) return;
        setTodos(response.items);
        setTotal(response.total);
      })
      .catch((loadError) => {
        if (active) setError(messageOf(loadError, 'Could not load your tasks.'));
      })
      .finally(() => {
        if (active) setListLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filters]);

  const reloadList = useCallback(async () => {
    const response = await todoApi.listTodos(filters);
    setTodos(response.items);
    setTotal(response.total);
  }, [filters]);

  const handleToggle = async (todo: Todo) => {
    const nextStatus = todo.status === 'done' ? 'todo' : 'done';
    setError(null);

    setTodos((current) =>
      current.map((item) =>
        item.id === todo.id
          ? {
              ...item,
              status: nextStatus,
              completedAt: nextStatus === 'done' ? new Date().toISOString() : null,
            }
          : item,
      ),
    );

    try {
      const { todo: saved } = await todoApi.toggleTodo(todo.id);

      if (filters.status !== 'all' || filters.due !== 'all') {
        await reloadList();
      } else {
        setTodos((current) => current.map((item) => (item.id === saved.id ? saved : item)));
      }

      void loadSideData();
    } catch (toggleError) {
      setTodos((current) => current.map((item) => (item.id === todo.id ? todo : item)));
      setError(
        messageOf(toggleError, `Could not update "${todo.title}". The change was rolled back.`),
      );
    }
  };

  const handleDelete = async (todo: Todo) => {
    if (!window.confirm(`Delete "${todo.title}"?`)) return;

    const snapshot = todos;
    setError(null);
    setTodos((current) => current.filter((item) => item.id !== todo.id));
    setTotal((current) => Math.max(0, current - 1));

    try {
      await todoApi.deleteTodo(todo.id);
      void loadSideData();
    } catch (deleteError) {
      setTodos(snapshot);
      setTotal(snapshot.length);
      setError(messageOf(deleteError, 'Could not delete the task. The change was rolled back.'));
    }
  };

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (todo: Todo) => {
    setEditing(todo);
    setFormError(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
    setFormError(null);
  };

  const handleSubmit = async (input: TodoInput) => {
    setSaving(true);
    setFormError(null);

    try {
      if (editing) {
        await todoApi.updateTodo(editing.id, input);
      } else {
        await todoApi.createTodo(input);
      }

      closeForm();
      await Promise.all([reloadList(), loadSideData()]);
    } catch (submitError) {
      setFormError(messageOf(submitError, 'Could not save the task.'));
      throw submitError;
    } finally {
      setSaving(false);
    }
  };

  const handleCreateProject = async (name: string) => {
    try {
      await projectApi.createProject(name);
      await loadSideData();
    } catch (projectError) {
      setError(messageOf(projectError, 'Could not create the project.'));
      throw projectError;
    }
  };

  const handleDeleteProject = async (project: Project) => {
    const message =
      project.counts.total > 0
        ? `Delete "${project.name}" and its ${project.counts.total} tasks?`
        : `Delete "${project.name}"?`;

    if (!window.confirm(message)) return;

    try {
      await projectApi.deleteProject(project.id);
      if (filters.projectId === project.id) {
        setFilters({ ...DEFAULT_FILTERS });
      }
      await Promise.all([loadSideData(), reloadList()]);
    } catch (projectError) {
      setError(messageOf(projectError, 'Could not delete the project.'));
    }
  };

  const handleReset = async () => {
    if (!window.confirm('Rebuild this board from the sample data?')) return;
    setError(null);
    try {
      await resetData();
      window.location.reload();
    } catch (resetError) {
      setError(messageOf(resetError, 'Could not reset the board.'));
    }
  };

  const selectView = (view: 'all' | 'today' | 'overdue') => {
    setFilters({ ...DEFAULT_FILTERS, due: view });
    setSearch('');
    setSidebarOpen(false);
  };

  const selectProject = (projectId: string | null) => {
    setFilters({ ...DEFAULT_FILTERS, projectId });
    setSearch('');
    setSidebarOpen(false);
  };

  const clearFilters = () => {
    setFilters({ ...DEFAULT_FILTERS, projectId: filters.projectId });
    setSearch('');
  };

  const selectedProject = projects.find((project) => project.id === filters.projectId) ?? null;
  const activeView: 'all' | 'today' | 'overdue' = selectedProject
    ? 'all'
    : filters.due === 'today'
      ? 'today'
      : filters.due === 'overdue'
        ? 'overdue'
        : 'all';

  const heading = selectedProject
    ? selectedProject.name
    : filters.due === 'today'
      ? 'Due today'
      : filters.due === 'overdue'
        ? 'Overdue'
        : 'All tasks';

  const hasFilters =
    filters.status !== 'all' || filters.priority !== 'all' || filters.due !== 'all' || filters.q !== '';

  return (
    <div className="app-shell">
      {user && (
        <Sidebar
          user={user}
          projects={projects}
          stats={stats}
          selectedProjectId={filters.projectId}
          activeView={activeView}
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onSelectView={selectView}
          onSelectProject={selectProject}
          onCreateProject={handleCreateProject}
          onDeleteProject={handleDeleteProject}
          onSignOut={() => void signOut()}
          onReset={() => void handleReset()}
        />
      )}

      <main className="main">
        <header className="topbar">
          <button
            className="icon-button menu-button"
            aria-label="Open menu"
            onClick={() => setSidebarOpen(true)}
          >
            <MenuIcon />
          </button>

          <div className="topbar-title">
            <h1>{heading}</h1>
            <p>
              {total} {total === 1 ? 'task' : 'tasks'}
              {filters.q ? ` matching "${filters.q}"` : ''}
            </p>
          </div>

          <button className="button new-task" onClick={openCreate}>
            <PlusIcon />
            <span>New task</span>
          </button>
        </header>

        {error && (
          <div className="banner" role="alert">
            <span>{error}</span>
            <button className="banner-dismiss" onClick={() => setError(null)}>
              Dismiss
            </button>
          </div>
        )}

        <StatsCards stats={stats} />

        <FilterBar
          filters={filters}
          counts={
            stats
              ? {
                  all: stats.total,
                  todo: stats.byStatus.todo,
                  in_progress: stats.byStatus.in_progress,
                  done: stats.byStatus.done,
                }
              : null
          }
          search={search}
          onSearchChange={setSearch}
          onChange={(patch) => setFilters((current) => ({ ...current, ...patch }))}
          onClear={clearFilters}
        />

        <TodoList
          todos={todos}
          loading={listLoading}
          onToggle={handleToggle}
          onEdit={openEdit}
          onDelete={handleDelete}
          onCreate={openCreate}
          hasFilters={hasFilters}
          onClearFilters={clearFilters}
        />
      </main>

      <button className="fab" aria-label="New task" onClick={openCreate}>
        <PlusIcon size={22} />
      </button>

      <TodoForm
        open={formOpen}
        todo={editing}
        projects={projects}
        defaultProjectId={filters.projectId}
        saving={saving}
        error={formError}
        onClose={closeForm}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
