import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '../src/app';
import { bearer, createUser } from './helpers';

let app: Express;
// A second app instance with the brute force protection switched on. The shared
// instance keeps it off so the other suites are not throttled.
let limitedApp: Express;

beforeAll(() => {
  app = createApp();
  limitedApp = createApp({ rateLimit: true });
});

describe('request hardening', () => {
  it('answers malformed JSON with 400 instead of 500', async () => {
    const response = await request(app)
      .post('/api/todos')
      .set('Content-Type', 'application/json')
      .send('{"title": ');

    expect(response.status).toBe(400);
    expect(response.body.error.message).toMatch(/not valid JSON/i);
  });

  it('answers an oversized body with 413', async () => {
    const response = await request(app)
      .post('/api/todos')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ title: 'x', notes: 'y'.repeat(200_000) }));

    expect(response.status).toBe(413);
  });

  it('does not put a stack trace in error responses outside development', async () => {
    const response = await request(app).get('/api/todos/not-an-id').set('Authorization', 'Bearer x');
    expect(response.body.error.stack).toBeUndefined();
  });

  it('rejects an access token signed with the refresh secret', async () => {
    const user = await createUser(app);
    const response = await request(app)
      .get('/api/auth/me')
      .set(bearer(user.refreshToken));

    expect(response.status).toBe(401);
  });

  it('rejects an unsigned (alg none) token', async () => {
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({ sub: '0123456789abcdef01234567', exp: Math.floor(Date.now() / 1000) + 600 }),
    ).toString('base64url');

    const response = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${header}.${payload}.`);

    expect(response.status).toBe(401);
  });

  it('rejects a correctly signed token whose subject is not a user id', async () => {
    const crypto = await import('node:crypto');
    const secret = process.env.JWT_ACCESS_SECRET as string;
    const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const head = encode({ alg: 'HS256', typ: 'JWT' });
    const body = encode({
      sub: 'not-an-object-id',
      email: 'x@y.z',
      iss: 'todo-app',
      aud: 'todo-app-web',
      exp: Math.floor(Date.now() / 1000) + 600,
    });
    const signature = crypto.createHmac('sha256', secret).update(`${head}.${body}`).digest('base64url');

    const response = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${head}.${body}.${signature}`);

    expect(response.status).toBe(401);
  });
});

describe('brute force protection', () => {
  it('locks the login endpoint after repeated wrong passwords', async () => {
    const user = await createUser(limitedApp);
    const statuses: number[] = [];

    for (let attempt = 0; attempt < 12; attempt += 1) {
      const response = await request(limitedApp)
        .post('/api/auth/login')
        .send({ email: user.email, password: 'definitely-wrong' });
      statuses.push(response.status);
    }

    expect(statuses.slice(0, 10).every((status) => status === 401)).toBe(true);
    expect(statuses.slice(10)).toContain(429);
  });

  it('sets a Retry-After style limit header on the auth endpoints', async () => {
    const response = await request(limitedApp)
      .post('/api/auth/login')
      .send({ email: 'someone@example.com', password: 'x' });

    expect(response.headers['ratelimit-limit'] ?? response.headers['ratelimit']).toBeDefined();
  });
});
