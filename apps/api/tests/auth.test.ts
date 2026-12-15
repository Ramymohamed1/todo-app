import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createApp } from '../src/app';
import { createUser } from './helpers';

let app: Express;

beforeAll(() => {
  app = createApp();
});

describe('POST /api/auth/register', () => {
  it('creates an account and returns both tokens', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Ramy Mohamed',
      email: 'rami@example.com',
      password: 'password123',
    });

    expect(response.status).toBe(201);
    expect(response.body.user).toMatchObject({ name: 'Ramy Mohamed', email: 'rami@example.com' });
    expect(response.body.user.id).toBeTruthy();
    expect(response.body.user.passwordHash).toBeUndefined();
    expect(typeof response.body.accessToken).toBe('string');
    expect(typeof response.body.refreshToken).toBe('string');
  });

  it('stores a hash, never the raw password', async () => {
    const { User } = await import('../src/models/user.model');
    await createUser(app, { email: 'hash@example.com', password: 'password123' });

    const stored = await User.findOne({ email: 'hash@example.com' }).select('+passwordHash');
    expect(stored?.passwordHash).toBeDefined();
    expect(stored?.passwordHash).not.toBe('password123');
    expect(stored?.passwordHash.startsWith('$2')).toBe(true);
  });

  it('rejects a duplicate email with 409', async () => {
    const user = await createUser(app);
    const response = await request(app).post('/api/auth/register').send({
      name: 'Someone else',
      email: user.email,
      password: 'password123',
    });

    expect(response.status).toBe(409);
  });

  it('rejects a short password with a field level message', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'Ramy Mohamed',
      email: 'short@example.com',
      password: 'short',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.details).toEqual(
      expect.arrayContaining([expect.objectContaining({ field: 'password' })]),
    );
  });
});

describe('POST /api/auth/login', () => {
  it('returns tokens for valid credentials', async () => {
    const user = await createUser(app);
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: user.password });

    expect(response.status).toBe(200);
    expect(response.body.accessToken).toBeTruthy();
  });

  it('rejects a wrong password with 401', async () => {
    const user = await createUser(app);
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'wrong-password' });

    expect(response.status).toBe(401);
  });

  it('does not reveal whether the email exists', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'password123' });

    expect(response.status).toBe(401);
    expect(response.body.error.message).toBe('Email or password is incorrect');
  });
});

describe('GET /api/auth/me', () => {
  it('returns the current user', async () => {
    const user = await createUser(app);
    const response = await request(app)
      .get('/api/auth/me')
      .set({ Authorization: `Bearer ${user.token}` });

    expect(response.status).toBe(200);
    expect(response.body.user.email).toBe(user.email);
  });

  it('rejects a missing token', async () => {
    const response = await request(app).get('/api/auth/me');
    expect(response.status).toBe(401);
  });

  it('rejects a malformed token', async () => {
    const response = await request(app)
      .get('/api/auth/me')
      .set({ Authorization: 'Bearer not-a-jwt' });
    expect(response.status).toBe(401);
  });
});

describe('POST /api/auth/refresh', () => {
  it('issues a new pair and revokes the used refresh token', async () => {
    const user = await createUser(app);

    const first = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: user.refreshToken });

    expect(first.status).toBe(200);
    expect(first.body.refreshToken).not.toBe(user.refreshToken);

    const reused = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: user.refreshToken });

    expect(reused.status).toBe(401);

    const second = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: first.body.refreshToken });

    expect(second.status).toBe(200);
  });
});

describe('POST /api/auth/logout', () => {
  it('revokes the refresh token', async () => {
    const user = await createUser(app);

    const logout = await request(app)
      .post('/api/auth/logout')
      .send({ refreshToken: user.refreshToken });

    expect(logout.status).toBe(204);

    const refresh = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: user.refreshToken });

    expect(refresh.status).toBe(401);
  });
});
