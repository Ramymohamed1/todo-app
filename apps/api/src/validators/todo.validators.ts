import { z } from 'zod';
import { TODO_PRIORITIES, TODO_STATUSES } from '../models/todo.model';

const objectIdString = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');
const dueDateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the YYYY-MM-DD format');

export const createTodoSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  notes: z.string().max(4000).optional(),
  status: z.enum(TODO_STATUSES).optional(),
  priority: z.enum(TODO_PRIORITIES).optional(),
  dueDate: dueDateString.nullable().optional(),
  tags: z.array(z.string().trim().min(1).max(24)).max(8).optional(),
  projectId: objectIdString.nullable().optional(),
});

export const updateTodoSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    notes: z.string().max(4000).optional(),
    status: z.enum(TODO_STATUSES).optional(),
    priority: z.enum(TODO_PRIORITIES).optional(),
    dueDate: dueDateString.nullable().optional(),
    tags: z.array(z.string().trim().min(1).max(24)).max(8).optional(),
    projectId: objectIdString.nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Send at least one field to update',
  });

export const listTodoQuerySchema = z.object({
  status: z.enum(['all', ...TODO_STATUSES]).default('all'),
  priority: z.enum(TODO_PRIORITIES).optional(),
  projectId: z.union([objectIdString, z.literal('none')]).optional(),
  q: z.string().trim().max(100).optional(),
  tag: z.string().trim().max(24).optional(),
  due: z.enum(['overdue', 'today', 'week', 'none']).optional(),
  today: dueDateString.optional(),
  sort: z.enum(['dueDate', 'priority', 'createdAt', 'title']).default('createdAt'),
  order: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export type CreateTodoInput = z.infer<typeof createTodoSchema>;
export type UpdateTodoInput = z.infer<typeof updateTodoSchema>;
export type ListTodoQuery = z.infer<typeof listTodoQuerySchema>;
