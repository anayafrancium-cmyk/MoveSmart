import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { transitRepository } from '../src/repositories/transitRepository.js';

describe('API Validation, Error Handling, and Rate Limiting', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('rejects missing fields on POST /api/routes with 400 VALIDATION_ERROR', async () => {
    const app = createApp();
    const res = await request(app).post('/api/routes').send({});
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects invalid stop UUIDs, invalid priority, negative budget, and invalid dates', async () => {
    const app = createApp();

    const invalidStop = await request(app).post('/api/routes').send({
      originStopId: 'liberty-market',
      destinationStopId: 'pu-new-campus',
    });
    expect(invalidStop.status).toBe(400);

    const invalidPriority = await request(app).post('/api/routes').send({
      originStopId: '11111111-1111-4111-8111-111111111111',
      destinationStopId: '22222222-2222-4222-8222-222222222222',
      priority: 'magical',
    });
    expect(invalidPriority.status).toBe(400);

    const negativeBudget = await request(app).post('/api/routes').send({
      originStopId: '11111111-1111-4111-8111-111111111111',
      destinationStopId: '22222222-2222-4222-8222-222222222222',
      maxBudgetPkr: -50,
    });
    expect(negativeBudget.status).toBe(400);

    const invalidDate = await request(app).post('/api/routes').send({
      originStopId: '11111111-1111-4111-8111-111111111111',
      destinationStopId: '22222222-2222-4222-8222-222222222222',
      arrivalDeadline: 'not-a-date',
    });
    expect(invalidDate.status).toBe(400);
  });

  it('rejects malformed JSON bodies cleanly without leaking stack traces', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/routes')
      .set('Content-Type', 'application/json')
      .send('{"originStopId": ');
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  it('handles database errors safely without exposing SQL details', async () => {
    vi.spyOn(transitRepository, 'getActiveModes').mockRejectedValueOnce(
      new Error('password authentication failed for user "postgres"')
    );
    const app = createApp();
    const res = await request(app).get('/api/modes');
    expect(res.status).toBe(500);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INTERNAL_SERVER_ERROR');
    expect(res.body.error.message).not.toContain('postgres');
  });

  it('protects administrative moderation endpoint from unauthenticated callers', async () => {
    const app = createApp();
    const res = await request(app)
      .patch('/api/reports/11111111-1111-4111-8111-111111111111/moderate')
      .send({ status: 'verified' });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('enforces API rate limiting when threshold is exceeded', async () => {
    const app = createApp({ rateLimitMax: 3 });
    vi.spyOn(transitRepository, 'getActiveModes').mockResolvedValue([]);

    await request(app).get('/api/modes').expect(200);
    await request(app).get('/api/modes').expect(200);
    await request(app).get('/api/modes').expect(200);
    const limited = await request(app).get('/api/modes');
    expect(limited.status).toBe(429);
    expect(limited.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
  });
});
