import bcrypt from 'bcryptjs';
import { env } from '../config/env';
import { User, type IUser } from '../models/user.model';
import { ApiError } from '../utils/ApiError';
import { hashToken, signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/token';
import type { LoginInput, RegisterInput } from '../validators/auth.validators';

const BCRYPT_ROUNDS = 10;
const MAX_ACTIVE_REFRESH_TOKENS = 10;

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface AuthResult {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
}

export function toPublicUser(user: IUser): PublicUser {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt.toISOString(),
  };
}

async function issueTokens(user: IUser): Promise<AuthResult> {
  const accessToken = signAccessToken(String(user._id), user.email);
  const refreshToken = signRefreshToken(String(user._id));
  const now = new Date();

  user.refreshTokens = user.refreshTokens
    .filter((record) => record.expiresAt > now)
    .slice(-(MAX_ACTIVE_REFRESH_TOKENS - 1));

  user.refreshTokens.push({
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(now.getTime() + env.refreshTtlDays * 24 * 60 * 60 * 1000),
    createdAt: now,
  });

  await user.save();

  return { user: toPublicUser(user), accessToken, refreshToken };
}

export async function register(input: RegisterInput): Promise<AuthResult> {
  const existing = await User.findOne({ email: input.email });
  if (existing) {
    throw ApiError.conflict('An account with that email already exists');
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const user = await User.create({
    name: input.name,
    email: input.email,
    passwordHash,
  });

  return issueTokens(user);
}

export async function login(input: LoginInput): Promise<AuthResult> {
  const user = await User.findOne({ email: input.email }).select('+passwordHash');
  if (!user) {
    throw ApiError.unauthorized('Email or password is incorrect');
  }

  const matches = await user.comparePassword(input.password);
  if (!matches) {
    throw ApiError.unauthorized('Email or password is incorrect');
  }

  return issueTokens(user);
}

export async function refresh(token: string): Promise<AuthResult> {
  let userId: string;
  try {
    userId = verifyRefreshToken(token).sub;
  } catch {
    throw ApiError.unauthorized('Refresh token is invalid or expired');
  }

  const user = await User.findById(userId);
  if (!user) {
    throw ApiError.unauthorized('Account no longer exists');
  }

  const tokenHash = hashToken(token);
  const stored = user.refreshTokens.find(
    (record) => record.tokenHash === tokenHash && record.expiresAt > new Date(),
  );

  if (!stored) {
    throw ApiError.unauthorized('Refresh token has been revoked');
  }

  user.refreshTokens = user.refreshTokens.filter((record) => record.tokenHash !== tokenHash);
  return issueTokens(user);
}

export async function logout(token: string): Promise<void> {
  let userId: string;
  try {
    userId = verifyRefreshToken(token).sub;
  } catch {
    return;
  }

  const user = await User.findById(userId);
  if (!user) return;

  const tokenHash = hashToken(token);
  user.refreshTokens = user.refreshTokens.filter((record) => record.tokenHash !== tokenHash);
  await user.save();
}
