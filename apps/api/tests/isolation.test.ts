import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '../src/app';
import { bearer, createProject, createTodo, createUser } from './helpers';

let app: Express;

beforeAll(() => {
  app = createApp();
});

describe('ownership isolation', () => {
  it('hides another user todos from the list', async () => {
    const alice = await createUser(app);
    const bob = await createUser(app);
    await createTodo(app, alice, { title: 'Alice private' });

    const response = await request(app).get('/api/todos').set(bearer(bob.token));

    expect(response.status).toBe(200);
    expect(response.body.total).toBe(0);
    expect(response.body.items).toEqual([]);
  });

  it('returns 404 when reading someone else todo', async () => {
    const alice = await createUser(app);
    const bob = await createUser(app);
    const todo = await createTodo(app, alice, { title: 'Alice private' });

    const response = await request(app)
      .get(`/api/todos/${todo.id}`)
      .set(bearer(bob.token));

    expect(response.status).toBe(404);
  });

  it('refuses to update or toggle someone else todo', async () => {
    const alice = await createUser(app);
    const bob = await createUser(app);
    const todo = await createTodo(app, alice, { title: 'Alice private' });

    const update = await request(app)
      .patch(`/api/todos/${todo.id}`)
      .set(bearer(bob.token))
      .send({ title: 'Hijacked' });
    expect(update.status).toBe(404);

    const toggle = await request(app)
      .post(`/api/todos/${todo.id}/toggle`)
      .set(bearer(bob.token));
    expect(toggle.status).toBe(404);

    const stillThere = await request(app)
      .get(`/api/todos/${todo.id}`)
      .set(bearer(alice.token));
    expect(stillThere.body.todo.title).toBe('Alice private');
    expect(stillThere.body.todo.status).toBe('todo');
  });

  it('refuses to delete someone else todo', async () => {
    const alice = await createUser(app);
    const bob = await createUser(app);
    const todo = await createTodo(app, alice);

    const response = await request(app)
      .delete(`/api/todos/${todo.id}`)
      .set(bearer(bob.token));
    expect(response.status).toBe(404);

    const check = await request(app)
      .get(`/api/todos/${todo.id}`)
      .set(bearer(alice.token));
    expect(check.status).toBe(200);
  });

  it('refuses to attach a todo to another user project', async () => {
    const alice = await createUser(app);
    const bob = await createUser(app);
    const aliceProject = await createProject(app, alice, { name: 'Alice work' });

    const response = await request(app)
      .post('/api/todos')
      .set(bearer(bob.token))
      .send({ title: 'Sneaky', projectId: aliceProject.id });

    expect(response.status).toBe(404);
    expect(response.body.error.message).toBe('Project not found');
  });

  it('keeps projects private', async () => {
    const alice = await createUser(app);
    const bob = await createUser(app);
    await createProject(app, alice, { name: 'Alice work' });

    const list = await request(app).get('/api/projects').set(bearer(bob.token));
    expect(list.status).toBe(200);
    expect(list.body.projects).toEqual([]);
  });

  it('refuses to rename or delete another user project', async () => {
    const alice = await createUser(app);
    const bob = await createUser(app);
    const project = await createProject(app, alice, { name: 'Alice work' });

    const rename = await request(app)
      .patch(`/api/projects/${project.id}`)
      .set(bearer(bob.token))
      .send({ name: 'Bob work' });
    expect(rename.status).toBe(404);

    const remove = await request(app)
      .delete(`/api/projects/${project.id}`)
      .set(bearer(bob.token));
    expect(remove.status).toBe(404);

    const stillThere = await request(app)
      .get('/api/projects')
      .set(bearer(alice.token));
    expect(stillThere.body.projects[0].name).toBe('Alice work');
  });

  it('scopes stats to the signed in user', async () => {
    const alice = await createUser(app);
    const bob = await createUser(app);
    await createTodo(app, alice, { title: 'One' });
    await createTodo(app, alice, { title: 'Two' });

    const response = await request(app).get('/api/stats').set(bearer(bob.token));
    expect(response.body.stats.total).toBe(0);
  });
});
