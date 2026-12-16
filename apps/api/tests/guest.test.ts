/**
 * Guest accounts are the entry point of the deployed demo, so the isolation they
 * promise has to be the real thing: server side ownership, not a hidden button.
 */
import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '../src/app';
import { Project } from '../src/models/project.model';
import { Todo } from '../src/models/todo.model';
import { User } from '../src/models/user.model';
import { sweepStaleGuests, GUEST_TTL_DAYS } from '../src/services/guest.service';
import { bearer, createTodo, createUser } from './helpers';

let app: Express;

beforeAll(() => {
  app = createApp();
});

async function newGuest() {
  const response = await request(app).post('/api/auth/guest');
  expect(response.status).toBe(201);
  return {
    token: response.body.accessToken as string,
    refreshToken: response.body.refreshToken as string,
    id: response.body.user.id as string,
  };
}

describe('guest accounts', () => {
  it('hands a visitor a seeded board without asking for anything', async () => {
    const response = await request(app).post('/api/auth/guest');
    expect(response.status).toBe(201);
    expect(response.body.user.isGuest).toBe(true);

    const projects = await request(app).get('/api/projects').set(bearer(response.body.accessToken));
    expect(projects.body.projects).toHaveLength(3);

    const todos = await request(app).get('/api/todos').set(bearer(response.body.accessToken));
    expect(todos.body.total).toBe(14);
  });

  it('keeps two visitors apart even though nobody signs in', async () => {
    const alice = await newGuest();
    const bob = await newGuest();

    const created = await request(app)
      .post('/api/todos')
      .set(bearer(alice.token))
      .send({ title: 'Alice only' });
    expect(created.status).toBe(201);

    const bobList = await request(app).get('/api/todos').set(bearer(bob.token));
    expect(bobList.body.items.map((todo: { title: string }) => todo.title)).not.toContain('Alice only');
    expect(bobList.body.total).toBe(14);

    const peek = await request(app).get(`/api/todos/${created.body.todo.id}`).set(bearer(bob.token));
    expect(peek.status).toBe(404);

    const steal = await request(app)
      .patch(`/api/todos/${created.body.todo.id}`)
      .set(bearer(bob.token))
      .send({ title: 'Hijacked' });
    expect(steal.status).toBe(404);
  });

  it('rebuilds only the account that asked for a reset', async () => {
    const alice = await newGuest();
    const bob = await newGuest();

    await request(app).post('/api/todos').set(bearer(alice.token)).send({ title: 'Alice extra' });
    await request(app).post('/api/todos').set(bearer(bob.token)).send({ title: 'Bob extra' });

    const reset = await request(app).post('/api/auth/guest/reset').set(bearer(alice.token));
    expect(reset.status).toBe(200);

    const aliceList = await request(app).get('/api/todos').set(bearer(alice.token));
    const bobList = await request(app).get('/api/todos').set(bearer(bob.token));

    expect(aliceList.body.total).toBe(14);
    expect(aliceList.body.items.map((todo: { title: string }) => todo.title)).not.toContain('Alice extra');
    expect(bobList.body.total).toBe(15);
    expect(bobList.body.items.map((todo: { title: string }) => todo.title)).toContain('Bob extra');
  });

  it('refuses a second reset while the first one holds the lock', async () => {
    const guest = await newGuest();

    const [first, second] = await Promise.all([
      request(app).post('/api/auth/guest/reset').set(bearer(guest.token)),
      request(app).post('/api/auth/guest/reset').set(bearer(guest.token)),
    ]);

    expect([first.status, second.status].sort()).toEqual([200, 409]);

    const todos = await request(app).get('/api/todos').set(bearer(guest.token));
    expect(todos.body.total).toBe(14);
    expect(
      todos.body.items.filter((todo: { title: string }) => todo.title === 'Fix the 500 on project delete'),
    ).toHaveLength(1);

    const guestDoc = await User.findById(guest.id).lean();
    expect(guestDoc?.dataResetLockedAt).toBeNull();
  });

  it('refuses to reset an account that is not a guest', async () => {
    const user = await createUser(app);
    const response = await request(app).post('/api/auth/guest/reset').set(bearer(user.token));
    expect(response.status).toBe(403);
  });

  it('sweeps guests nobody came back to, and leaves the others alone', async () => {
    const stale = await newGuest();
    const recent = await newGuest();

    const old = new Date(Date.now() - (GUEST_TTL_DAYS + 1) * 24 * 60 * 60 * 1000);
    await User.updateOne({ _id: stale.id }, { $set: { lastSeenAt: old } });

    const removed = await sweepStaleGuests();
    expect(removed).toBeGreaterThanOrEqual(1);

    expect(await User.findById(stale.id)).toBeNull();
    expect(await Todo.countDocuments({ owner: stale.id })).toBe(0);
    expect(await Project.countDocuments({ owner: stale.id })).toBe(0);

    expect(await User.findById(recent.id)).not.toBeNull();
    expect(await Todo.countDocuments({ owner: recent.id })).toBe(14);
  });

  it('does not sweep a real account that has been quiet', async () => {
    const user = await createUser(app);
    await createTodo(app, user, { title: 'Still mine' });
    const old = new Date(Date.now() - (GUEST_TTL_DAYS + 30) * 24 * 60 * 60 * 1000);
    await User.updateOne({ _id: user.id }, { $set: { lastSeenAt: old } });

    await sweepStaleGuests();

    expect(await User.findById(user.id)).not.toBeNull();
    expect(await Todo.countDocuments({ owner: user.id })).toBe(1);
  });
});
