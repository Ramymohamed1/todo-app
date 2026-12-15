import request from 'supertest';
import type { Express } from 'express';

export interface TestUser {
  id: string;
  email: string;
  password: string;
  token: string;
  refreshToken: string;
}

let counter = 0;

export async function createUser(
  app: Express,
  overrides: Partial<{ name: string; email: string; password: string }> = {},
): Promise<TestUser> {
  counter += 1;
  const email = overrides.email ?? `user${counter}@test.dev`;
  const password = overrides.password ?? 'password123';

  const response = await request(app)
    .post('/api/auth/register')
    .send({ name: overrides.name ?? 'Test User', email, password });

  if (response.status !== 201) {
    throw new Error(`Registration failed: ${response.status} ${JSON.stringify(response.body)}`);
  }

  return {
    id: response.body.user.id,
    email,
    password,
    token: response.body.accessToken,
    refreshToken: response.body.refreshToken,
  };
}

export function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

export function isoDay(offsetDays = 0): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

export async function createTodo(
  app: Express,
  user: TestUser,
  body: Record<string, unknown> = {},
) {
  const response = await request(app)
    .post('/api/todos')
    .set(bearer(user.token))
    .send({ title: 'Default todo', ...body });

  if (response.status !== 201) {
    throw new Error(`Todo creation failed: ${response.status} ${JSON.stringify(response.body)}`);
  }

  return response.body.todo;
}

export async function createProject(
  app: Express,
  user: TestUser,
  body: Record<string, unknown> = {},
) {
  const response = await request(app)
    .post('/api/projects')
    .set(bearer(user.token))
    .send({ name: 'Work', ...body });

  if (response.status !== 201) {
    throw new Error(`Project creation failed: ${response.status} ${JSON.stringify(response.body)}`);
  }

  return response.body.project;
}
