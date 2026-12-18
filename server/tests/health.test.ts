import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

describe('Health endpoint', () => {
  it('returns structured JSON without exposing secrets', async () => {
    const app = createApp();
    const res = await request(app).get('/health');
    expect([200, 503]).toContain(res.status);
    expect(res.body).toHaveProperty('service', 'movesmart-api');
    expect(res.body).toHaveProperty('database');
    expect(res.body).toHaveProperty('ai');
    expect(JSON.stringify(res.body)).not.toContain('AQ.');
    expect(JSON.stringify(res.body)).not.toContain('DATABASE_URL');
  });

  it('returns 404 structured error for unknown routes', async () => {
    const app = createApp();
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
  });
});
