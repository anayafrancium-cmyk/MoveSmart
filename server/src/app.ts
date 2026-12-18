import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { checkDatabaseHealth } from './db/pool.js';
import { requestLogger } from './middleware/requestLogger.js';
import { errorHandler } from './middleware/errorHandler.js';
import { optionalAuth } from './middleware/auth.js';
import { NotFoundError } from './utils/errors.js';
import { transitRouter } from './routes/transitRoutes.js';
import { routingRouter } from './routes/routingRoutes.js';
import { assistantRouter } from './routes/assistantRoutes.js';
import { journeyRouter } from './routes/journeyRoutes.js';
import { feedbackRouter } from './routes/feedbackRoutes.js';
import { reportRouter } from './routes/reportRoutes.js';
import { authRouter } from './routes/authRoutes.js';

export function createApp(options?: { rateLimitMax?: number }) {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: env.clientOrigin.split(',').map((o) => o.trim()),
      credentials: true,
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(requestLogger);

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: options?.rateLimitMax ?? 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please wait a few minutes before trying again.',
      },
    },
  });

  app.use('/api', apiLimiter);
  app.use('/api', optionalAuth);

  // Health check endpoint (never exposes secrets)
  app.get('/health', async (_req, res) => {
    const dbHealth = await checkDatabaseHealth();
    const status = dbHealth.connected ? 200 : 503;

    res.status(status).json({
      success: dbHealth.connected,
      status: dbHealth.connected ? 'ok' : 'degraded',
      service: 'movesmart-api',
      timestamp: new Date().toISOString(),
      environment: env.nodeEnv,
      database: {
        connected: dbHealth.connected,
        ...(dbHealth.serverVersion ? { version: dbHealth.serverVersion } : {}),
      },
      ai: {
        configured: Boolean(env.geminiApiKey),
        model: env.geminiModel,
      },
    });
  });

  // Mount API routes
  app.use('/api', transitRouter);
  app.use('/api', routingRouter);
  app.use('/api', assistantRouter);
  app.use('/api', journeyRouter);
  app.use('/api', feedbackRouter);
  app.use('/api', reportRouter);
  app.use('/api', authRouter);

  app.use((_req, _res, next) => {
    next(new NotFoundError('Endpoint not found', 'ROUTE_NOT_FOUND'));
  });

  app.use(errorHandler);

  return app;
}
