import { Types } from 'mongoose';
import { Todo, type TodoPriority, type TodoStatus } from '../models/todo.model';
import { addUtcDays, parseDueDate, startOfUtcDay } from '../utils/dates';
import { serializeTodo, type TodoView } from './todo.service';

export interface StatsView {
  total: number;
  open: number;
  completed: number;
  completionRate: number;
  byStatus: Record<TodoStatus, number>;
  byPriority: Record<TodoPriority, number>;
  overdue: number;
  dueToday: number;
  dueThisWeek: number;
  completedLast7Days: number;
  overdueTodos: TodoView[];
  dueTodayTodos: TodoView[];
}

interface GroupRow {
  _id: string;
  count: number;
}

export async function getStats(ownerId: string, todayIso?: string): Promise<StatsView> {
  const owner = new Types.ObjectId(ownerId);
  const today = (todayIso ? parseDueDate(todayIso) : null) ?? startOfUtcDay();
  const tomorrow = addUtcDays(today, 1);
  const weekAhead = addUtcDays(today, 7);
  const weekAgo = addUtcDays(today, -7);

  const [statusRows, priorityRows, overdue, dueToday, dueThisWeek, completedLast7Days] =
    await Promise.all([
      Todo.aggregate<GroupRow>([{ $match: { owner } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      Todo.aggregate<GroupRow>([{ $match: { owner } }, { $group: { _id: '$priority', count: { $sum: 1 } } }]),
      Todo.countDocuments({ owner, status: { $ne: 'done' }, dueDate: { $ne: null, $lt: today } }),
      Todo.countDocuments({ owner, status: { $ne: 'done' }, dueDate: { $gte: today, $lt: tomorrow } }),
      Todo.countDocuments({ owner, status: { $ne: 'done' }, dueDate: { $gte: today, $lt: weekAhead } }),
      Todo.countDocuments({ owner, status: 'done', completedAt: { $gte: weekAgo } }),
    ]);

  const byStatus: Record<TodoStatus, number> = { todo: 0, in_progress: 0, done: 0 };
  for (const row of statusRows) {
    if (row._id in byStatus) byStatus[row._id as TodoStatus] = row.count;
  }

  const byPriority: Record<TodoPriority, number> = { low: 0, medium: 0, high: 0 };
  for (const row of priorityRows) {
    if (row._id in byPriority) byPriority[row._id as TodoPriority] = row.count;
  }

  const total = byStatus.todo + byStatus.in_progress + byStatus.done;
  const open = byStatus.todo + byStatus.in_progress;

  const overdueTodos = await Todo.find({
    owner,
    status: { $ne: 'done' },
    dueDate: { $ne: null, $lt: today },
  })
    .sort({ dueDate: 1 })
    .limit(5)
    .populate('project')
    .lean();

  const dueTodayTodos = await Todo.find({
    owner,
    status: { $ne: 'done' },
    dueDate: { $gte: today, $lt: tomorrow },
  })
    .sort({ priorityRank: -1 })
    .limit(5)
    .populate('project')
    .lean();

  return {
    total,
    open,
    completed: byStatus.done,
    completionRate: total === 0 ? 0 : Math.round((byStatus.done / total) * 100),
    byStatus,
    byPriority,
    overdue,
    dueToday,
    dueThisWeek,
    completedLast7Days,
    overdueTodos: overdueTodos.map(serializeTodo),
    dueTodayTodos: dueTodayTodos.map(serializeTodo),
  };
}
