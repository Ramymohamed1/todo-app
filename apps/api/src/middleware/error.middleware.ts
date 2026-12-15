import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError';
import { env } from '../config/env';

export function notFound(req: Request, _res: Response, next: NextFunction) {
  next(ApiError.notFound(`Route ${req.method} ${req.originalUrl} not found`));
}

interface ErrorBody {
  error: {
    message: string;
    details?: unknown;
    stack?: string;
  };
}

interface BodyParserError extends Error {
  type?: string;
  status?: number;
  statusCode?: number;
}

/**
 * Body parser failures (bad JSON, oversized payloads) are the client's fault, not
 * ours, so they answer 400/413 instead of a generic 500.
 */
function fromBodyParser(error: BodyParserError): { statusCode: number; message: string } | null {
  if (error.type === 'entity.parse.failed') {
    return { statusCode: 400, message: 'Request body is not valid JSON' };
  }
  if (error.type === 'entity.too.large') {
    return { statusCode: 413, message: 'Request body is too large' };
  }
  if (error.type === 'charset.unsupported' || error.type === 'encoding.unsupported') {
    return { statusCode: 415, message: 'Unsupported request body encoding' };
  }
  return null;
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  let statusCode = 500;
  let message = 'Internal server error';
  let details: unknown;

  if (error instanceof ApiError) {
    statusCode = error.statusCode;
    message = error.message;
    details = error.details;
  } else if (error instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message = 'Validation failed';
    details = Object.values(error.errors).map((item) => ({
      field: item.path,
      message: item.message,
    }));
  } else if (error instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = `Invalid value for ${error.path}`;
  } else if (typeof error === 'object' && error !== null && (error as { code?: number }).code === 11000) {
    statusCode = 409;
    message = 'That value is already taken';
    details = (error as { keyValue?: unknown }).keyValue;
  } else if (error instanceof Error) {
    const parsed = fromBodyParser(error as BodyParserError);
    if (parsed) {
      statusCode = parsed.statusCode;
      message = parsed.message;
    } else if (env.isDevelopment) {
      message = error.message;
    }
  }

  const body: ErrorBody = { error: { message } };
  if (details !== undefined) body.error.details = details;
  // Stack traces are a development aid only, and only when NODE_ENV says so.
  if (env.isDevelopment && error instanceof Error && error.stack) {
    body.error.stack = error.stack;
  }

  res.status(statusCode).json(body);
}
