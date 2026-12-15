import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { User, type IUser } from '../models/user.model';
import { ApiError } from '../utils/ApiError';
import { verifyAccessToken } from '../utils/token';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: IUser;
    }
  }
}

export const requireAuth: RequestHandler = async (
  req: Request,
  _res: Response,
  next: NextFunction,
) => {
  try {
    const header = req.headers.authorization ?? '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
      throw ApiError.unauthorized('Missing bearer token');
    }

    let payload: { sub: string };
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw ApiError.unauthorized('Access token is invalid or expired');
    }

    const user = await User.findById(payload.sub);
    if (!user) {
      throw ApiError.unauthorized('Account no longer exists');
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

export function currentUser(req: Request): IUser {
  if (!req.user) {
    throw ApiError.unauthorized();
  }
  return req.user;
}
