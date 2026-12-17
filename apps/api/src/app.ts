import fs from 'node:fs';
import path from 'node:path';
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

  // A deployed instance serves the built client from the same origin, so the
  // service URL is the app itself and the client's default "/api" base points
  // back at this server. In development apps/web/dist is usually absent, and
  // Vite serves the client on its own port.
  const clientDir = path.resolve(__dirname, '../../web/dist');
  const clientIndex = path.join(clientDir, 'index.html');
  if (fs.existsSync(clientIndex)) {
    app.use(express.static(clientDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next();
      if (req.path === '/api' || req.path.startsWith('/api/')) return next();
      if (path.extname(req.path)) return next();
      res.sendFile(clientIndex);
    });
  }

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
