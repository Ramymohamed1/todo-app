import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { Project, Stats, User } from '../types';
import { initials, pluralize } from '../lib/format';
import { CloseIcon, LogoutIcon, PlusIcon } from './icons';

interface SidebarProps {
  user: User;
  projects: Project[];
  stats: Stats | null;
  selectedProjectId: string | null;
  activeView: 'all' | 'today' | 'overdue';
  open: boolean;
  onClose: () => void;
  onSelectView: (view: 'all' | 'today' | 'overdue') => void;
  onSelectProject: (projectId: string | null) => void;
  onCreateProject: (name: string) => Promise<void>;
  onDeleteProject: (project: Project) => void;
  onSignOut: () => void;
  onReset: () => void;
}

export function Sidebar({
  user,
  projects,
  stats,
  selectedProjectId,
  activeView,
  open,
  onClose,
  onSelectView,
  onSelectProject,
  onCreateProject,
  onDeleteProject,
  onSignOut,
  onReset,
}: SidebarProps) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  const submitProject = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await onCreateProject(name.trim());
      setName('');
      setAdding(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {open && <button className="sidebar-scrim" aria-label="Close menu" onClick={onClose} />}
      <aside className={`sidebar${open ? ' sidebar-open' : ''}`}>
        <div className="sidebar-head">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span className="brand-name">Todo App</span>
          </div>
          <button className="icon-button sidebar-close" aria-label="Close menu" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>

        <nav className="nav">
          <button
            className={`nav-item${activeView === 'all' && !selectedProjectId ? ' is-active' : ''}`}
            onClick={() => onSelectView('all')}
          >
            <span>All tasks</span>
            <span className="nav-count">{stats?.total ?? 0}</span>
          </button>
          <button
            className={`nav-item${activeView === 'today' ? ' is-active' : ''}`}
            onClick={() => onSelectView('today')}
          >
            <span>Due today</span>
            <span className="nav-count">{stats?.dueToday ?? 0}</span>
          </button>
          <button
            className={`nav-item${activeView === 'overdue' ? ' is-active' : ''}`}
            onClick={() => onSelectView('overdue')}
          >
            <span>Overdue</span>
            <span className={`nav-count${(stats?.overdue ?? 0) > 0 ? ' is-alert' : ''}`}>
              {stats?.overdue ?? 0}
            </span>
          </button>
        </nav>

        <div className="sidebar-section">
          <div className="sidebar-section-head">
            <span>Projects</span>
            <button
              className="icon-button"
              aria-label="Add project"
              onClick={() => setAdding((value) => !value)}
            >
              <PlusIcon size={16} />
            </button>
          </div>

          <div className="project-list">
            {projects.map((project) => (
              <div
                key={project.id}
                className={`project-row${selectedProjectId === project.id ? ' is-active' : ''}`}
              >
                <button className="project-button" onClick={() => onSelectProject(project.id)}>
                  <span className="project-dot" style={{ background: project.color }} />
                  <span className="project-name">{project.name}</span>
                  <span className="project-count">
                    {project.counts.open}/{project.counts.total}
                  </span>
                </button>
                <button
                  className="icon-button project-delete"
                  aria-label={`Delete ${project.name}`}
                  onClick={() => onDeleteProject(project)}
                >
                  <CloseIcon size={14} />
                </button>
              </div>
            ))}
            {projects.length === 0 && <p className="sidebar-empty">No projects yet</p>}
          </div>

          {adding && (
            <form className="project-form" onSubmit={submitProject}>
              <input
                autoFocus
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Project name"
                maxLength={60}
              />
              <button type="submit" className="button button-small" disabled={busy || !name.trim()}>
                Add
              </button>
            </form>
          )}
        </div>

        <div className="sidebar-foot">
          <div className="user-chip">
            <span className="avatar">{initials(user.name)}</span>
            <span className="user-meta">
              <span className="user-name">{user.name}</span>
              <span className="user-email">{user.email}</span>
            </span>
          </div>
          <button className="button button-ghost button-small" onClick={onSignOut}>
            <LogoutIcon />
            Sign out
          </button>
          {user.isGuest && (
            <>
              <button className="button button-ghost button-small" onClick={onReset}>
                Reset my data
              </button>
              <Link className="sidebar-signin" to="/login">
                Sign in with a real account
              </Link>
            </>
          )}
          {stats && (
            <p className="sidebar-summary">
              {stats.open} open, {stats.completed} done
              {stats.completedLast7Days > 0
                ? `, ${stats.completedLast7Days} ${pluralize(stats.completedLast7Days, 'task')} finished this week`
                : ''}
              .
            </p>
          )}
        </div>
      </aside>
    </>
  );
}
