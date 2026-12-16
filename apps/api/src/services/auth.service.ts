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
  isGuest: boolean;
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
    isGuest: Boolean(user.isGuest),
  };
}

export async function issueTokens(user: IUser): Promise<AuthResult> {
  const accessToken = signAccessToken(String(user._id), user.email);
  const refreshToken = signRefreshToken(String(user._id));
  const now = new Date();
  const expiresAt = new Date(now.getTime() + env.refreshTtlDays * 24 * 60 * 60 * 1000);

  // Two writes instead of reading the array, editing it and saving it back: a
  // read-modify-write would let two sign-ins at the same moment each save their
  // own copy of the list and drop the other session's token.
  await User.updateOne({ _id: user._id }, { $pull: { refreshTokens: { expiresAt: { $lte: now } } } });
  await User.updateOne(
    { _id: user._id },
    {
      $push: {
        refreshTokens: {
          $each: [{ tokenHash: hashToken(refreshToken), expiresAt, createdAt: now }],
          $slice: -MAX_ACTIVE_REFRESH_TOKENS,
        },
      },
    },
  );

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

  const tokenHash = hashToken(token);

  // Consume the token in one atomic update. Reading the user, finding the record
  // and saving it back lets two requests that arrive together both see the token
  // and both rotate it, which is exactly the replay rotation is supposed to stop.
  // The $pull runs only for the request whose filter still matches, so one wins.
  const user = await User.findOneAndUpdate(
    {
      _id: userId,
      refreshTokens: { $elemMatch: { tokenHash, expiresAt: { $gt: new Date() } } },
    },
    { $pull: { refreshTokens: { tokenHash } } },
    { new: true },
  );

  if (!user) {
    throw ApiError.unauthorized('Refresh token has been revoked');
  }

  return issueTokens(user);
}

export async function logout(token: string): Promise<void> {
  let userId: string;
  try {
    userId = verifyRefreshToken(token).sub;
  } catch {
    return;
  }

  await User.updateOne(
    { _id: userId },
    { $pull: { refreshTokens: { tokenHash: hashToken(token) } } },
  );
}
