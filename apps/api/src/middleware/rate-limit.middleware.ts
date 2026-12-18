import { rateLimit, type RateLimitRequestHandler } from 'express-rate-limit';
import type { Request } from 'express';


/**
 * Login and registration are the two endpoints worth guessing at, so they get a
 * much tighter budget than the rest of the API. The key includes the email when
 * the body carries one, so one attacker cannot lock out every account from a
 * single IP, and one account cannot be hammered from a rotating IP pool without
 * each IP burning its own budget.
 */
function keyFor(req: Request): string {
  const email = typeof req.body?.email === 'string' ? req.body.email.toLowerCase().trim() : '';
  const ip = req.ip ?? req.socket.remoteAddress ?? 'unknown';
  return `${ip}|${email}`;
}

function build(options: {
  windowMs: number;
  limit: number;
  message: string;
}): RateLimitRequestHandler {
  return rateLimit({
    windowMs: options.windowMs,
    limit: options.limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: keyFor,
    message: { error: { message: options.message } },
  });
}

export function createRateLimiters() {
  return {
    login: build({
      windowMs: 15 * 60 * 1000,
      limit: 10,
      message: 'Too many sign-in attempts. Try again in a few minutes.',
    }),
    register: build({
      windowMs: 60 * 60 * 1000,
      limit: 20,
      message: 'Too many accounts created from here. Try again later.',
    }),
    // A visitor needs one board, so five an hour is generous. It is low because
    // each one writes an account, three projects and a dozen todos: the ceiling
    // is there to stop a script minting boards in a loop, not to ration people.
    guest: build({
      windowMs: 60 * 60 * 1000,
      limit: 5,
      message: 'Too many demo boards created from here. Try again later.',
    }),
    refresh: build({
      windowMs: 15 * 60 * 1000,
      limit: 60,
      message: 'Too many token refreshes. Try again in a few minutes.',
    }),
  };
}
