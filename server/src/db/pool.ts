import pg from 'pg';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

const { Pool } = pg;

const isLocalDb =
  env.databaseUrl.includes('localhost') ||
  env.databaseUrl.includes('127.0.0.1') ||
  env.databaseUrl.includes('::1');

export const pool = new Pool({
  connectionString: env.databaseUrl,
  max: 15,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
  ...(env.nodeEnv === 'production' && !isLocalDb
    ? { ssl: { rejectUnauthorized: false } }
    : {}),
});

pool.on('error', (err) => {
  logger.error('Unexpected PostgreSQL pool error', { error: err.message });
});

export async function checkDatabaseHealth(): Promise<{ connected: boolean; serverVersion?: string; error?: string }> {
  try {
    const result = await pool.query<{ version: string }>('SELECT version() AS version');
    const version = result.rows[0]?.version?.split(' ').slice(0, 2).join(' ');
    return { connected: true, serverVersion: version };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown database error';
    return { connected: false, error: message };
  }
}

export async function closePool(): Promise<void> {
  await pool.end();
}
