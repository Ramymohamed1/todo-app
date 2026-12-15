import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

const ISSUER = 'todo-app';
const AUDIENCE = 'todo-app-web';
const ALGORITHM = 'HS256' as const;

export interface AccessTokenPayload {
  sub: string;
  email: string;
}

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;

export function signAccessToken(userId: string, email: string): string {
  const payload: AccessTokenPayload = { sub: userId, email };
  return jwt.sign(payload, env.accessSecret, {
    algorithm: ALGORITHM,
    expiresIn: env.accessTtlSeconds,
    issuer: ISSUER,
    audience: AUDIENCE,
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.accessSecret, {
    algorithms: [ALGORITHM],
    issuer: ISSUER,
    audience: AUDIENCE,
  });

  if (typeof decoded === 'string' || typeof decoded.sub !== 'string' || !OBJECT_ID.test(decoded.sub)) {
    throw new Error('Malformed access token');
  }

  return { sub: decoded.sub, email: typeof decoded.email === 'string' ? decoded.email : '' };
}

export function signRefreshToken(userId: string): string {
  return jwt.sign({ sub: userId }, env.refreshSecret, {
    algorithm: ALGORITHM,
    expiresIn: env.refreshTtlDays * 24 * 60 * 60,
    issuer: ISSUER,
    audience: AUDIENCE,
    jwtid: crypto.randomUUID(),
  });
}

export function verifyRefreshToken(token: string): { sub: string } {
  const decoded = jwt.verify(token, env.refreshSecret, {
    algorithms: [ALGORITHM],
    issuer: ISSUER,
    audience: AUDIENCE,
  });

  if (typeof decoded === 'string' || typeof decoded.sub !== 'string' || !OBJECT_ID.test(decoded.sub)) {
    throw new Error('Malformed refresh token');
  }

  return { sub: decoded.sub };
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}
