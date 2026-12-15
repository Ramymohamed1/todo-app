import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '../src/app';
import { bearer, createProject, createTodo, createUser } from './helpers';

let app: Express;

beforeAll(() => {
  app = createApp();
});

describe('projects', () => {
  it('creates a project with a color', async () => {
    const user = await createUser(app);
    const response = await request(app)
      .post('/api/projects')
      .set(bearer(user.token))
      .send({ name: 'Learning', color: '#b25dd1' });

    expect(response.status).toBe(201);
    expect(response.body.project).toMatchObject({
      name: 'Learning',
      color: '#b25dd1',
      counts: { total: 0, open: 0, done: 0 },
    });
  });

  it('rejects a bad color', async () => {
    const user = await createUser(app);
    const response = await request(app)
      .post('/api/projects')
      .set(bearer(user.token))
      .send({ name: 'Learning', color: 'purple' });

    expect(response.status).toBe(400);
  });

  it('rejects a duplicate name for the same user', async () => {
    const user = await createUser(app);
    await createProject(app, user, { name: 'Work' });

    const response = await request(app)
      .post('/api/projects')
      .set(bearer(user.token))
      .send({ name: 'Work' });

    expect(response.status).toBe(409);
  });

  it('returns counts per project', async () => {
    const user = await createUser(app);
    const project = await createProject(app, user, { name: 'Work' });
    await createTodo(app, user, { title: 'Open', projectId: project.id });
    await createTodo(app, user, { title: 'Done', projectId: project.id, status: 'done' });

    const response = await request(app).get('/api/projects').set(bearer(user.token));

    expect(response.status).toBe(200);
    expect(response.body.projects[0].counts).toEqual({ total: 2, open: 1, done: 1 });
  });

  it('renames a project', async () => {
    const user = await createUser(app);
    const project = await createProject(app, user, { name: 'Work' });

    const response = await request(app)
      .patch(`/api/projects/${project.id}`)
      .set(bearer(user.token))
      .send({ name: 'Client work' });

    expect(response.status).toBe(200);
    expect(response.body.project.name).toBe('Client work');
  });

  it('deletes a project and its todos', async () => {
    const user = await createUser(app);
    const project = await createProject(app, user, { name: 'Work' });
    await createTodo(app, user, { title: 'Inside', projectId: project.id });
    await createTodo(app, user, { title: 'Outside' });

    const response = await request(app)
      .delete(`/api/projects/${project.id}`)
      .set(bearer(user.token));

    expect(response.status).toBe(200);
    expect(response.body.deletedTodos).toBe(1);

    const todos = await request(app).get('/api/todos').set(bearer(user.token));
    expect(todos.body.total).toBe(1);
    expect(todos.body.items[0].title).toBe('Outside');
  });
});

describe('health', () => {
  it('responds on /health', async () => {
    const response = await request(app).get('/health');
    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
  });
});
