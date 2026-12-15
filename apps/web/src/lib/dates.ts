import type { TodoPriority } from '../types';

export function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

export function addDaysIso(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export type DueTone = 'overdue' | 'today' | 'soon' | 'later' | 'none';

export interface DueInfo {
  label: string;
  tone: DueTone;
}

export function describeDue(dueDate: string | null, isDone: boolean): DueInfo {
  if (!dueDate) return { label: 'No date', tone: 'none' };

  const due = dueDate.slice(0, 10);
  const today = todayIso();

  if (due === today) return { label: isDone ? 'Due today' : 'Today', tone: 'today' };
  if (due === addDaysIso(today, 1)) return { label: 'Tomorrow', tone: 'soon' };
  if (due === addDaysIso(today, -1)) return { label: 'Yesterday', tone: isDone ? 'later' : 'overdue' };
  if (due < today) return { label: formatShort(due), tone: isDone ? 'later' : 'overdue' };
  return { label: formatShort(due), tone: 'later' };
}

function formatShort(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

export const PRIORITY_LABEL: Record<TodoPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};
