import { env } from './config/env.js';
import { createApp } from './app.js';
import { closePool, checkDatabaseHealth } from './db/pool.js';
import { logger } from './utils/logger.js';

const app = createApp();

const server = app.listen(env.port, async () => {
  const dbHealth = await checkDatabaseHealth();
  logger.info('MoveSmart API server started', {
    port: env.port,
    environment: env.nodeEnv,
    databaseConnected: dbHealth.connected,
    geminiConfigured: Boolean(env.geminiApiKey),
  });
  if (!dbHealth.connected) {
    logger.warn('Database is not reachable at startup. Check DATABASE_URL and PostgreSQL service.', {
      error: dbHealth.error,
    });
  }
});

let shuttingDown = false;

async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`Received ${signal}, shutting down MoveSmart API gracefully...`);

  server.close(async (err) => {
    if (err) {
      logger.error('Error closing HTTP server', { error: err.message });
    }
    try {
      await closePool();
      logger.info('PostgreSQL connection pool closed');
      process.exit(0);
    } catch (poolErr) {
      logger.error('Error closing PostgreSQL pool', {
        error: poolErr instanceof Error ? poolErr.message : String(poolErr),
      });
      process.exit(1);
    }
  });

  setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
