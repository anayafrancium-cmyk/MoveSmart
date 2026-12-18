import dotenv from 'dotenv';
import { z } from 'zod';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from server root when present
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL is required (e.g. postgresql://postgres:password@localhost:5432/movesmart)')
    .default('postgresql://postgres:postgres@localhost:5432/movesmart'),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().optional().default('gemini-3.5-flash-lite'),
  JWT_SECRET: z.string().min(16).optional(),
  ADMIN_API_KEY: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const data = parsed.data;

if (data.NODE_ENV === 'production' && !data.JWT_SECRET) {
  console.error('JWT_SECRET must be set (at least 16 characters) in production.');
  process.exit(1);
}

export const env = {
  port: data.PORT,
  nodeEnv: data.NODE_ENV,
  databaseUrl: data.DATABASE_URL,
  clientOrigin: data.CLIENT_ORIGIN,
  geminiApiKey: data.GEMINI_API_KEY.trim(),
  geminiModel: (data.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim(),
  jwtSecret: data.JWT_SECRET || 'movesmart_dev_only_secret_change_in_prod',
  adminApiKey: data.ADMIN_API_KEY.trim(),
} as const;
