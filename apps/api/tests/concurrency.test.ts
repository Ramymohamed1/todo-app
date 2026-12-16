/**
 * Two requests that pass the same check and then both write is the failure this
 * suite is here to catch. Every case runs the two requests together with
 * Promise.all rather than one after the other, because sequential calls pass even
 * when the code is a read-modify-write.
 */
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '../src/app';
import { Todo } from '../src/models/todo.model';
import * as todoService from '../src/services/todo.service';
import { bearer, createProject, createTodo, createUser } from './helpers';

let app: Express;

beforeAll(() => {
  app = createApp();
});

describe('interleaved writes', () => {
  it('lets only one of two concurrent refreshes spend the same refresh token', async () => {
    const user = await createUser(app);

    const [first, second] = await Promise.all([
      request(app).post('/api/auth/refresh').send({ refreshToken: user.refreshToken }),
      request(app).post('/api/auth/refresh').send({ refreshToken: user.refreshToken }),
    ]);

    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([200, 401]);

    const winner = first.status === 200 ? first : second;
    const loser = first.status === 200 ? second : first;

    // The pair the winner got is the only live one, and the token it replaced is dead.
    const reuse = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: user.refreshToken });
    expect(reuse.status).toBe(401);
    expect(loser.body.error.message).toMatch(/revoked/i);

    const rotated = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: winner.body.refreshToken });
    expect(rotated.status).toBe(200);
  });

  it('creates one account when the same email registers twice at once', async () => {
    const body = { name: 'Race Condition', email: 'race@test.dev', password: 'password123' };

    const [first, second] = await Promise.all([
      request(app).post('/api/auth/register').send(body),
      request(app).post('/api/auth/register').send(body),
    ]);

    expect([first.status, second.status].sort()).toEqual([201, 409]);
  });

  it('creates one project when the same name arrives twice at once', async () => {
    const user = await createUser(app);

    const [first, second] = await Promise.all([
      request(app).post('/api/projects').set(bearer(user.token)).send({ name: 'Shared name' }),
      request(app).post('/api/projects').set(bearer(user.token)).send({ name: 'Shared name' }),
    ]);

    expect([first.status, second.status].sort()).toEqual([201, 409]);
  });

  it('counts two toggles that land together as two toggles', async () => {
    const user = await createUser(app);
    const todo = await createTodo(app, user, { title: 'Toggle race' });

    const [first, second] = await Promise.all([
      request(app).post(`/api/todos/${todo.id}/toggle`).set(bearer(user.token)),
      request(app).post(`/api/todos/${todo.id}/toggle`).set(bearer(user.token)),
    ]);

    expect([first.status, second.status]).toEqual([200, 200]);

    // Two flips from "todo" land back on "todo", and the timestamp follows the status.
    const fresh = await request(app).get(`/api/todos/${todo.id}`).set(bearer(user.token));
    expect(fresh.body.todo.status).toBe('todo');
    expect(fresh.body.todo.completedAt).toBeNull();
  });

  it('counts two toggles issued in the same tick as two toggles', async () => {
    const user = await createUser(app);
    const todo = await createTodo(app, user, { title: 'Toggle race, service level' });

    // No HTTP in between, so both calls are inside the read before either writes.
    await Promise.all([
      todoService.toggleTodo(user.id, todo.id),
      todoService.toggleTodo(user.id, todo.id),
    ]);

    const fresh = await Todo.findById(todo.id).lean();
    expect(fresh?.status).toBe('todo');
    expect(fresh?.completedAt).toBeNull();
  });

  it('never leaves a todo pointing at a project deleted at the same moment', async () => {
    const user = await createUser(app);

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const project = await createProject(app, user, { name: `Race ${attempt}` });

      const [created, deleted] = await Promise.all([
        request(app)
          .post('/api/todos')
          .set(bearer(user.token))
          .send({ title: `Raced todo ${attempt}`, projectId: project.id }),
        request(app).delete(`/api/projects/${project.id}`).set(bearer(user.token)),
      ]);

      expect(deleted.status).toBe(200);
      // Either the todo was created before the project went and was swept with it,
      // or it was refused because the project was already gone.
      expect([201, 404]).toContain(created.status);

      const orphans = await Todo.countDocuments({ project: project.id });
      expect(orphans).toBe(0);
    }
  });
});
