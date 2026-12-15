import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '../src/app';
import { bearer, createProject, createTodo, createUser, isoDay } from './helpers';

let app: Express;

beforeAll(() => {
  app = createApp();
});

async function list(appInstance: Express, token: string, query = '') {
  const response = await request(appInstance).get(`/api/todos${query}`).set(bearer(token));
  expect(response.status).toBe(200);
  return response.body;
}

describe('todo filters', () => {
  it('filters by status', async () => {
    const user = await createUser(app);
    await createTodo(app, user, { title: 'Open one' });
    await createTodo(app, user, { title: 'Doing one', status: 'in_progress' });
    await createTodo(app, user, { title: 'Done one', status: 'done' });

    const done = await list(app, user.token, '?status=done');
    expect(done.total).toBe(1);
    expect(done.items[0].title).toBe('Done one');

    const open = await list(app, user.token, '?status=in_progress');
    expect(open.total).toBe(1);
  });

  it('filters by priority', async () => {
    const user = await createUser(app);
    await createTodo(app, user, { title: 'High', priority: 'high' });
    await createTodo(app, user, { title: 'Low', priority: 'low' });

    const high = await list(app, user.token, '?priority=high');
    expect(high.total).toBe(1);
    expect(high.items[0].title).toBe('High');
  });

  it('searches title and notes case insensitively', async () => {
    const user = await createUser(app);
    await createTodo(app, user, { title: 'Renew the domain', notes: 'Card expires in May' });
    await createTodo(app, user, { title: 'Buy milk' });

    const byTitle = await list(app, user.token, '?q=DOMAIN');
    expect(byTitle.total).toBe(1);

    const byNotes = await list(app, user.token, '?q=expires');
    expect(byNotes.total).toBe(1);

    const none = await list(app, user.token, '?q=spaceship');
    expect(none.total).toBe(0);
  });

  it('treats regex characters in the search as text', async () => {
    const user = await createUser(app);
    await createTodo(app, user, { title: 'Review (part 2)' });
    await createTodo(app, user, { title: 'Something else' });

    const result = await list(app, user.token, '?q=(part');
    expect(result.total).toBe(1);
    expect(result.items[0].title).toBe('Review (part 2)');
  });

  it('filters by tag and by project', async () => {
    const user = await createUser(app);
    const project = await createProject(app, user, { name: 'Work' });
    await createTodo(app, user, { title: 'Tagged', tags: ['api'], projectId: project.id });
    await createTodo(app, user, { title: 'Untagged' });

    const byTag = await list(app, user.token, '?tag=api');
    expect(byTag.total).toBe(1);
    expect(byTag.items[0].title).toBe('Tagged');

    const byProject = await list(app, user.token, `?projectId=${project.id}`);
    expect(byProject.total).toBe(1);
    expect(byProject.items[0].project.name).toBe('Work');

    const noProject = await list(app, user.token, '?projectId=none');
    expect(noProject.total).toBe(1);
    expect(noProject.items[0].title).toBe('Untagged');
  });

  it('filters overdue, due today and due this week', async () => {
    const user = await createUser(app);
    await createTodo(app, user, { title: 'Late', dueDate: isoDay(-2) });
    await createTodo(app, user, { title: 'Today', dueDate: isoDay(0) });
    await createTodo(app, user, { title: 'Soon', dueDate: isoDay(3) });
    await createTodo(app, user, { title: 'Far', dueDate: isoDay(30) });
    await createTodo(app, user, { title: 'No date' });
    await createTodo(app, user, { title: 'Late but done', dueDate: isoDay(-2), status: 'done' });

    const overdue = await list(app, user.token, '?due=overdue');
    expect(overdue.total).toBe(1);
    expect(overdue.items[0].title).toBe('Late');

    const today = await list(app, user.token, '?due=today');
    expect(today.total).toBe(1);
    expect(today.items[0].title).toBe('Today');

    const week = await list(app, user.token, '?due=week');
    expect(week.items.map((item: { title: string }) => item.title).sort()).toEqual([
      'Soon',
      'Today',
    ]);

    const noDate = await list(app, user.token, '?due=none');
    expect(noDate.total).toBe(1);
  });

  it('uses the calendar day sent by the client for due filters', async () => {
    const user = await createUser(app);
    await createTodo(app, user, { title: 'Due today', dueDate: isoDay(0) });

    const today = await list(app, user.token, `?due=today&today=${isoDay(0)}`);
    expect(today.total).toBe(1);

    const tomorrow = await list(app, user.token, `?due=today&today=${isoDay(1)}`);
    expect(tomorrow.total).toBe(0);

    const stats = await request(app)
      .get(`/api/stats?today=${isoDay(0)}`)
      .set(bearer(user.token));
    expect(stats.body.stats.dueToday).toBe(1);
  });

  it('sorts by due date with undated todos last', async () => {
    const user = await createUser(app);
    await createTodo(app, user, { title: 'Later', dueDate: isoDay(5) });
    await createTodo(app, user, { title: 'No date' });
    await createTodo(app, user, { title: 'Earlier', dueDate: isoDay(-1) });

    const result = await list(app, user.token, '?sort=dueDate&order=asc');
    expect(result.items.map((item: { title: string }) => item.title)).toEqual([
      'Earlier',
      'Later',
      'No date',
    ]);
  });

  it('keeps completed todos at the end of a due date sort', async () => {
    const user = await createUser(app);
    await createTodo(app, user, { title: 'Done early', dueDate: isoDay(-4), status: 'done' });
    await createTodo(app, user, { title: 'Open later', dueDate: isoDay(4) });

    const result = await list(app, user.token, '?sort=dueDate&order=asc');
    expect(result.items.map((item: { title: string }) => item.title)).toEqual([
      'Open later',
      'Done early',
    ]);
  });

  it('sorts by priority', async () => {
    const user = await createUser(app);
    await createTodo(app, user, { title: 'Low', priority: 'low' });
    await createTodo(app, user, { title: 'High', priority: 'high' });
    await createTodo(app, user, { title: 'Medium', priority: 'medium' });

    const result = await list(app, user.token, '?sort=priority&order=desc');
    expect(result.items.map((item: { title: string }) => item.title)).toEqual([
      'High',
      'Medium',
      'Low',
    ]);
  });

  it('rejects an unknown sort field', async () => {
    const user = await createUser(app);
    const response = await request(app)
      .get('/api/todos?sort=priorityRank')
      .set(bearer(user.token));
    expect(response.status).toBe(400);
  });
});

describe('GET /api/stats', () => {
  it('counts by status and flags overdue and due today', async () => {
    const user = await createUser(app);
    await createTodo(app, user, { title: 'Open' });
    await createTodo(app, user, { title: 'Doing', status: 'in_progress' });
    await createTodo(app, user, { title: 'Done', status: 'done' });
    await createTodo(app, user, { title: 'Late', dueDate: isoDay(-1) });
    await createTodo(app, user, { title: 'Today', dueDate: isoDay(0), priority: 'high' });

    const response = await request(app).get('/api/stats').set(bearer(user.token));
    expect(response.status).toBe(200);

    const { stats } = response.body;
    expect(stats.total).toBe(5);
    expect(stats.byStatus).toEqual({ todo: 3, in_progress: 1, done: 1 });
    expect(stats.open).toBe(4);
    expect(stats.completed).toBe(1);
    expect(stats.overdue).toBe(1);
    expect(stats.dueToday).toBe(1);
    expect(stats.overdueTodos[0].title).toBe('Late');
    expect(stats.dueTodayTodos[0].title).toBe('Today');
    expect(stats.byPriority.high).toBe(1);
  });
});
