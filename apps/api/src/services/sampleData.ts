/**
 * The sample content a brand new account starts with. One definition, used by
 * both the seed script and guest account creation, so a visitor's first board
 * looks exactly like the seeded demo.
 */
import type { TodoPriority, TodoStatus } from '../models/todo.model';

export interface SampleProject {
  name: string;
  color: string;
}

export interface SampleTodo {
  title: string;
  notes: string;
  project: string | null;
  priority: TodoPriority;
  status: TodoStatus;
  dueInDays: number | null;
  tags: string[];
}

export const SAMPLE_PROJECTS: SampleProject[] = [
  { name: 'Work', color: '#4f6bed' },
  { name: 'Personal', color: '#2f9e6f' },
  { name: 'Learning', color: '#b25dd1' },
];

export const SAMPLE_TODOS: SampleTodo[] = [
  {
    title: 'Ship the invoices export endpoint',
    notes: 'CSV for the finance team. Reuse the pagination helper and add a date range filter.',
    project: 'Work',
    priority: 'high',
    status: 'in_progress',
    dueInDays: 0,
    tags: ['api', 'invoices'],
  },
  {
    title: 'Review Ahmed pull request for the auth refactor',
    notes: 'Focus on the refresh token rotation and the missing test for expired tokens.',
    project: 'Work',
    priority: 'high',
    status: 'todo',
    dueInDays: -1,
    tags: ['review', 'auth'],
  },
  {
    title: 'Fix the 500 on project delete',
    notes: 'Happens when a project has no todos. The populate call returns null.',
    project: 'Work',
    priority: 'high',
    status: 'todo',
    dueInDays: -2,
    tags: ['bug'],
  },
  {
    title: 'Write the sprint notes for last week',
    notes: 'Three shipped items, one slipped. Keep it to half a page.',
    project: 'Work',
    priority: 'medium',
    status: 'done',
    dueInDays: -3,
    tags: ['writing'],
  },
  {
    title: 'Move the todo app to the new repo layout',
    notes: 'apps/api and apps/web, one root script to run both.',
    project: 'Work',
    priority: 'medium',
    status: 'done',
    dueInDays: -5,
    tags: ['refactor'],
  },
  {
    title: 'Renew the domain before it expires',
    notes: 'Card on file is the old one. Check the renewal price first.',
    project: 'Personal',
    priority: 'high',
    status: 'todo',
    dueInDays: 3,
    tags: ['admin'],
  },
  {
    title: 'Book the dentist appointment',
    notes: 'Ask for a morning slot, the clinic gets busy after 4pm.',
    project: 'Personal',
    priority: 'medium',
    status: 'todo',
    dueInDays: 1,
    tags: ['health'],
  },
  {
    title: 'Call the landlord about the water heater',
    notes: 'Third time this month. Mention the noise as well.',
    project: 'Personal',
    priority: 'high',
    status: 'todo',
    dueInDays: 0,
    tags: ['home'],
  },
  {
    title: 'Plan the Cairo weekend',
    notes: 'Museum on Saturday, dinner in Zamalek. Check the train times.',
    project: 'Personal',
    priority: 'low',
    status: 'todo',
    dueInDays: 6,
    tags: ['travel'],
  },
  {
    title: 'Finish the NestJS testing chapter',
    notes: 'Overriding providers, then e2e with a real database.',
    project: 'Learning',
    priority: 'medium',
    status: 'in_progress',
    dueInDays: 2,
    tags: ['nestjs', 'testing'],
  },
  {
    title: 'Read the MongoDB aggregation pipeline docs',
    notes: 'The $facet stage is the part I keep skipping.',
    project: 'Learning',
    priority: 'low',
    status: 'todo',
    dueInDays: null,
    tags: ['mongodb'],
  },
  {
    title: 'Rebuild the portfolio site with the new project',
    notes: 'Screenshot, one paragraph, link to the repo. No template copy.',
    project: 'Learning',
    priority: 'medium',
    status: 'todo',
    dueInDays: 9,
    tags: ['portfolio', 'frontend'],
  },
  {
    title: 'Practice two SQL window function problems',
    notes: 'Ranking per group and a running total.',
    project: 'Learning',
    priority: 'low',
    status: 'done',
    dueInDays: -1,
    tags: ['sql'],
  },
  {
    title: 'Set up the staging environment variables',
    notes: 'Atlas connection string, JWT secrets, and the CORS origin for the preview build.',
    project: null,
    priority: 'medium',
    status: 'todo',
    dueInDays: 4,
    tags: ['devops'],
  },
];
