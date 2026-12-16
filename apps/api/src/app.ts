import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler, notFound } from './middleware/error.middleware';
import { createRateLimiters } from './middleware/rate-limit.middleware';
import routes from './routes';

export interface AppOptions {
  /** Brute force protection on the auth endpoints. Off by default in the test run. */
  rateLimit?: boolean;
}

export function createApp(options: AppOptions = {}): Express {
  const rateLimitEnabled = options.rateLimit ?? !env.isTest;
  const app = express();

  app.disable('x-powered-by');
  // Behind a proxy the client IP lives in X-Forwarded-For; without this the
  // rate limiters would see the proxy address for every visitor.
  if (env.isProduction) app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigins,
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      credentials: false,
      maxAge: 600,
    }),
  );
  app.use(express.json({ limit: '100kb' }));

  if (rateLimitEnabled) {
    const limiters = createRateLimiters();
    app.use('/api/auth/login', limiters.login);
    app.use('/api/auth/register', limiters.register);
    app.use('/api/auth/refresh', limiters.refresh);
    app.use('/api/auth/guest', limiters.guest);
  }

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok', uptime: process.uptime() });
  });

  app.use('/api', routes);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
