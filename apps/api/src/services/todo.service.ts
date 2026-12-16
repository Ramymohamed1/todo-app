import { Types, type PipelineStage } from 'mongoose';
import { Todo, type TodoPriority, type TodoStatus } from '../models/todo.model';
import { ApiError } from '../utils/ApiError';
import { addUtcDays, parseDueDate, startOfUtcDay } from '../utils/dates';
import { Project } from '../models/project.model';
import { findOwnedProject } from './project.service';
import type { CreateTodoInput, ListTodoQuery, UpdateTodoInput } from '../validators/todo.validators';

export interface TodoProjectRef {
  id: string;
  name: string;
  color: string;
}

export interface TodoView {
  id: string;
  title: string;
  notes: string;
  status: TodoStatus;
  priority: TodoPriority;
  dueDate: string | null;
  tags: string[];
  project: TodoProjectRef | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TodoListResult {
  items: TodoView[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

const FAR_FUTURE = new Date('2999-12-31T00:00:00.000Z');
const LONG_PAST = new Date('1900-01-01T00:00:00.000Z');

type RawTodo = Record<string, any>;

export function serializeTodo(doc: RawTodo): TodoView {
  const project = doc.project;
  const projectRef: TodoProjectRef | null =
    project && typeof project === 'object' && project.name
      ? { id: String(project._id), name: project.name, color: project.color ?? '#4f6bed' }
      : null;

  return {
    id: String(doc._id),
    title: doc.title,
    notes: doc.notes ?? '',
    status: doc.status,
    priority: doc.priority,
    dueDate: doc.dueDate ? new Date(doc.dueDate).toISOString() : null,
    tags: doc.tags ?? [],
    project: projectRef,
    completedAt: doc.completedAt ? new Date(doc.completedAt).toISOString() : null,
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildMatch(ownerId: string, query: ListTodoQuery): Record<string, unknown> {
  const owner = new Types.ObjectId(ownerId);
  const match: Record<string, unknown> = { owner };
  const today = (query.today ? parseDueDate(query.today) : null) ?? startOfUtcDay();
  const tomorrow = addUtcDays(today, 1);
  const weekAhead = addUtcDays(today, 7);

  if (query.status !== 'all') {
    match.status = query.status;
  } else if (query.due === 'overdue') {
    match.status = { $ne: 'done' };
  }

  if (query.priority) {
    match.priority = query.priority;
  }

  if (query.projectId) {
    match.project =
      query.projectId === 'none' ? null : new Types.ObjectId(query.projectId);
  }

  if (query.tag) {
    match.tags = query.tag.toLowerCase();
  }

  if (query.q) {
    const pattern = new RegExp(escapeRegex(query.q), 'i');
    match.$or = [{ title: pattern }, { notes: pattern }, { tags: pattern }];
  }

  switch (query.due) {
    case 'overdue':
      match.dueDate = { $ne: null, $lt: today };
      break;
    case 'today':
      match.dueDate = { $gte: today, $lt: tomorrow };
      break;
    case 'week':
      match.dueDate = { $gte: today, $lt: weekAhead };
      break;
    case 'none':
      match.dueDate = null;
      break;
    default:
      break;
  }

  return match;
}

export async function listTodos(ownerId: string, query: ListTodoQuery): Promise<TodoListResult> {
  const match = buildMatch(ownerId, query);
  const direction = query.order === 'asc' ? 1 : -1;
  const dueFallback = direction === 1 ? FAR_FUTURE : LONG_PAST;

  // Completed todos always sink to the bottom, whatever the chosen sort is.
  let sort: Record<string, 1 | -1>;
  switch (query.sort) {
    case 'dueDate':
      sort = { doneSortValue: 1, dueSortValue: direction, priorityRank: -1, _id: 1 };
      break;
    case 'priority':
      sort = { doneSortValue: 1, priorityRank: direction, dueSortValue: 1, _id: 1 };
      break;
    case 'title':
      sort = { doneSortValue: 1, title: direction, _id: 1 };
      break;
    default:
      sort = { doneSortValue: 1, createdAt: direction, _id: 1 };
  }

  const skip = (query.page - 1) * query.limit;

  const pipeline: PipelineStage[] = [
    { $match: match },
    {
      $addFields: {
        dueSortValue: { $ifNull: ['$dueDate', dueFallback] },
        doneSortValue: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] },
      },
    },
    { $sort: sort },
    { $skip: skip },
    { $limit: query.limit },
    {
      $lookup: {
        from: 'projects',
        localField: 'project',
        foreignField: '_id',
        as: 'projectDoc',
      },
    },
    { $unwind: { path: '$projectDoc', preserveNullAndEmptyArrays: true } },
    { $addFields: { project: '$projectDoc' } },
    { $project: { projectDoc: 0, dueSortValue: 0, doneSortValue: 0, __v: 0 } },
  ];

  const [rows, total] = await Promise.all([
    Todo.aggregate<RawTodo>(pipeline),
    Todo.countDocuments(match),
  ]);

  return {
    items: rows.map(serializeTodo),
    total,
    page: query.page,
    limit: query.limit,
    pages: Math.max(1, Math.ceil(total / query.limit)),
  };
}

async function loadTodo(ownerId: string, todoId: string) {
  const todo = await Todo.findOne({ _id: todoId, owner: ownerId });
  if (!todo) {
    throw ApiError.notFound('Todo not found');
  }
  return todo;
}

export async function getTodo(ownerId: string, todoId: string): Promise<TodoView> {
  const todo = await loadTodo(ownerId, todoId);
  await todo.populate('project');
  return serializeTodo(todo.toObject());
}

export async function createTodo(ownerId: string, input: CreateTodoInput): Promise<TodoView> {
  const owner = new Types.ObjectId(ownerId);
  let projectId: Types.ObjectId | null = null;

  if (input.projectId) {
    const project = await findOwnedProject(ownerId, input.projectId);
    projectId = project._id;
  }

  const status: TodoStatus = input.status ?? 'todo';
  const todo = await Todo.create({
    owner,
    project: projectId,
    title: input.title,
    notes: input.notes ?? '',
    status,
    priority: input.priority ?? 'medium',
    dueDate: parseDueDate(input.dueDate),
    tags: input.tags ?? [],
    completedAt: status === 'done' ? new Date() : null,
  });

  // The project check above and the insert are two separate writes, so a project
  // deleted in between would leave this todo pointing at nothing. Check once more
  // after the insert and take the todo back out if the project is gone; combined
  // with deleteProject removing the project before its todos, either order ends
  // with no todo attached to a deleted project.
  if (projectId) {
    const stillThere = await Project.exists({ _id: projectId, owner });
    if (!stillThere) {
      await Todo.deleteOne({ _id: todo._id, owner });
      throw ApiError.notFound('Project not found');
    }
  }

  await todo.populate('project');
  return serializeTodo(todo.toObject());
}

export async function updateTodo(
  ownerId: string,
  todoId: string,
  input: UpdateTodoInput,
): Promise<TodoView> {
  const todo = await loadTodo(ownerId, todoId);

  if (input.title !== undefined) todo.title = input.title;
  if (input.notes !== undefined) todo.notes = input.notes;
  if (input.priority !== undefined) todo.priority = input.priority;
  if (input.tags !== undefined) todo.tags = input.tags;
  if (input.dueDate !== undefined) todo.dueDate = parseDueDate(input.dueDate);

  if (input.projectId !== undefined) {
    if (input.projectId === null) {
      todo.project = null;
    } else {
      const project = await findOwnedProject(ownerId, input.projectId);
      todo.project = project._id;
    }
  }

  if (input.status !== undefined) {
    todo.status = input.status;
    todo.completedAt =
      input.status === 'done' ? (todo.completedAt ?? new Date()) : null;
  }

  await todo.save();
  await todo.populate('project');
  return serializeTodo(todo.toObject());
}

export async function toggleTodo(ownerId: string, todoId: string): Promise<TodoView> {
  const owner = new Types.ObjectId(ownerId);
  const now = new Date();

  // Two conditional updates instead of read, decide, save. The old shape let two
  // toggles that arrived together both read "todo", both decide "done", and both
  // write it, so two clicks counted once. Each update below matches on the state
  // it is changing, so the second request sees the first one's result.
  const completed = await Todo.findOneAndUpdate(
    { _id: todoId, owner, status: { $ne: 'done' } },
    { $set: { status: 'done', completedAt: now } },
    { new: true },
  ).populate('project');

  const todo =
    completed ??
    (await Todo.findOneAndUpdate(
      { _id: todoId, owner, status: 'done' },
      { $set: { status: 'todo', completedAt: null } },
      { new: true },
    ).populate('project'));

  if (!todo) {
    throw ApiError.notFound('Todo not found');
  }

  return serializeTodo(todo.toObject());
}

export async function deleteTodo(ownerId: string, todoId: string): Promise<{ id: string }> {
  const todo = await Todo.findOneAndDelete({ _id: todoId, owner: ownerId });
  if (!todo) {
    throw ApiError.notFound('Todo not found');
  }
  return { id: String(todo._id) };
}
