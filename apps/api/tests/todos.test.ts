import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '../src/app';
import { bearer, createTodo, createUser, isoDay } from './helpers';

let app: Express;

beforeAll(() => {
  app = createApp();
});

describe('POST /api/todos', () => {
  it('requires authentication', async () => {
    const response = await request(app).post('/api/todos').send({ title: 'No auth' });
    expect(response.status).toBe(401);
  });

  it('creates a todo with defaults', async () => {
    const user = await createUser(app);
    const response = await request(app)
      .post('/api/todos')
      .set(bearer(user.token))
      .send({ title: 'Write the README' });

    expect(response.status).toBe(201);
    expect(response.body.todo).toMatchObject({
      title: 'Write the README',
      status: 'todo',
      priority: 'medium',
      dueDate: null,
      tags: [],
      project: null,
    });
    expect(response.body.todo.id).toBeTruthy();
  });

  it('normalises tags and accepts a due date', async () => {
    const user = await createUser(app);
    const todo = await createTodo(app, user, {
      title: 'Ship it',
      dueDate: isoDay(2),
      tags: ['API', ' api ', 'Release'],
      priority: 'high',
    });

    expect(todo.tags).toEqual(['api', 'release']);
    expect(todo.priority).toBe('high');
    expect(todo.dueDate.slice(0, 10)).toBe(isoDay(2));
  });

  it('rejects an empty title', async () => {
    const user = await createUser(app);
    const response = await request(app)
      .post('/api/todos')
      .set(bearer(user.token))
      .send({ title: '   ' });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toBe('Validation failed');
  });

  it('rejects an unknown priority', async () => {
    const user = await createUser(app);
    const response = await request(app)
      .post('/api/todos')
      .set(bearer(user.token))
      .send({ title: 'Bad priority', priority: 'urgent' });

    expect(response.status).toBe(400);
  });
});

describe('GET /api/todos', () => {
  it('returns only the signed in user todos with pagination metadata', async () => {
    const user = await createUser(app);
    await createTodo(app, user, { title: 'First' });
    await createTodo(app, user, { title: 'Second' });

    const response = await request(app).get('/api/todos').set(bearer(user.token));

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(2);
    expect(response.body.items).toHaveLength(2);
    expect(response.body.page).toBe(1);
    expect(response.body.pages).toBe(1);
  });

  it('paginates', async () => {
    const user = await createUser(app);
    for (let index = 0; index < 5; index += 1) {
      await createTodo(app, user, { title: `Todo ${index}` });
    }

    const response = await request(app)
      .get('/api/todos?page=2&limit=2')
      .set(bearer(user.token));

    expect(response.body.items).toHaveLength(2);
    expect(response.body.pages).toBe(3);
    expect(response.body.total).toBe(5);
  });
});

describe('GET /api/todos/:id', () => {
  it('returns a single todo', async () => {
    const user = await createUser(app);
    const todo = await createTodo(app, user, { title: 'Single' });

    const response = await request(app)
      .get(`/api/todos/${todo.id}`)
      .set(bearer(user.token));

    expect(response.status).toBe(200);
    expect(response.body.todo.title).toBe('Single');
  });

  it('returns 404 for a missing id', async () => {
    const user = await createUser(app);
    const response = await request(app)
      .get('/api/todos/64b7f9f1f1f1f1f1f1f1f1f1')
      .set(bearer(user.token));

    expect(response.status).toBe(404);
  });

  it('returns 400 for a malformed id', async () => {
    const user = await createUser(app);
    const response = await request(app).get('/api/todos/not-an-id').set(bearer(user.token));
    expect(response.status).toBe(400);
  });
});

describe('PATCH /api/todos/:id', () => {
  it('updates fields and sets completedAt when moved to done', async () => {
    const user = await createUser(app);
    const todo = await createTodo(app, user, { title: 'Old title' });

    const response = await request(app)
      .patch(`/api/todos/${todo.id}`)
      .set(bearer(user.token))
      .send({ title: 'New title', priority: 'high', status: 'done' });

    expect(response.status).toBe(200);
    expect(response.body.todo.title).toBe('New title');
    expect(response.body.todo.priority).toBe('high');
    expect(response.body.todo.status).toBe('done');
    expect(response.body.todo.completedAt).toBeTruthy();
  });

  it('clears completedAt when a done todo goes back to todo', async () => {
    const user = await createUser(app);
    const todo = await createTodo(app, user, { title: 'Done one', status: 'done' });

    const response = await request(app)
      .patch(`/api/todos/${todo.id}`)
      .set(bearer(user.token))
      .send({ status: 'todo' });

    expect(response.body.todo.status).toBe('todo');
    expect(response.body.todo.completedAt).toBeNull();
  });

  it('rejects an empty update', async () => {
    const user = await createUser(app);
    const todo = await createTodo(app, user);

    const response = await request(app)
      .patch(`/api/todos/${todo.id}`)
      .set(bearer(user.token))
      .send({});

    expect(response.status).toBe(400);
  });
});

describe('POST /api/todos/:id/toggle', () => {
  it('flips between todo and done', async () => {
    const user = await createUser(app);
    const todo = await createTodo(app, user);

    const first = await request(app)
      .post(`/api/todos/${todo.id}/toggle`)
      .set(bearer(user.token));
    expect(first.body.todo.status).toBe('done');
    expect(first.body.todo.completedAt).toBeTruthy();

    const second = await request(app)
      .post(`/api/todos/${todo.id}/toggle`)
      .set(bearer(user.token));
    expect(second.body.todo.status).toBe('todo');
    expect(second.body.todo.completedAt).toBeNull();
  });
});

describe('DELETE /api/todos/:id', () => {
  it('deletes the todo and returns 404 on the second call', async () => {
    const user = await createUser(app);
    const todo = await createTodo(app, user);

    const first = await request(app)
      .delete(`/api/todos/${todo.id}`)
      .set(bearer(user.token));
    expect(first.status).toBe(200);
    expect(first.body).toEqual({ id: todo.id });

    const second = await request(app)
      .delete(`/api/todos/${todo.id}`)
      .set(bearer(user.token));
    expect(second.status).toBe(404);
  });
});
