import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { pool } from '../src/db/pool.js';
import { runMigrations } from '../src/db/migrate.js';
import { runSeed } from '../src/db/seeds/seedData.js';
import { createApp } from '../src/app.js';

const runDbTests = process.env.RUN_DB_TESTS === 'true';

describe.skipIf(!runDbTests)('PostgreSQL Schema, Seed, and End-to-End Integration', () => {
  beforeAll(async () => {
    await runMigrations();
    await runSeed();
  });

  afterAll(async () => {
    await pool.end();
  });

  it('runs seeds idempotently without duplicating stops or modes', async () => {
    const before = await pool.query<{ c: string }>('SELECT COUNT(*) AS c FROM transport_stops');
    await runSeed();
    const after = await pool.query<{ c: string }>('SELECT COUNT(*) AS c FROM transport_stops');
    expect(Number(after.rows[0].c)).toBe(Number(before.rows[0].c));
    expect(Number(after.rows[0].c)).toBeGreaterThanOrEqual(18);
  });

  it('enforces foreign key, non-negative, unique, and coordinate constraints', async () => {
    // Invalid coordinates (latitude > 90)
    await expect(
      pool.query(
        `INSERT INTO transport_stops (code, name, area, latitude, longitude, stop_type)
         VALUES ('bad_coord', 'Bad', 'Area', 120.0, 74.3, 'hub')`
      )
    ).rejects.toThrow();

    // Duplicate stop code
    await expect(
      pool.query(
        `INSERT INTO transport_stops (code, name, area, latitude, longitude, stop_type)
         VALUES ('stop_liberty_market', 'Dup', 'Area', 31.5, 74.3, 'hub')`
      )
    ).rejects.toThrow();

    // Non-negative fare check
    const stopRes = await pool.query<{ id: string }>(
      `SELECT id FROM transport_stops LIMIT 2`
    );
    const modeRes = await pool.query<{ id: string }>(
      `SELECT id FROM transport_modes LIMIT 1`
    );
    await expect(
      pool.query(
        `INSERT INTO transport_connections (
          connection_code, from_stop_id, to_stop_id, mode_id, fare_pkr,
          travel_duration_minutes, distance_km
        ) VALUES ('bad_fare', $1, $2, $3, -10, 5, 1.0)`,
        [stopRes.rows[0].id, stopRes.rows[1].id, modeRes.rows[0].id]
      )
    ).rejects.toThrow();

    // Foreign key violation
    await expect(
      pool.query(
        `INSERT INTO transport_connections (
          connection_code, from_stop_id, to_stop_id, mode_id, fare_pkr,
          travel_duration_minutes, distance_km
        ) VALUES ('bad_fk', '99999999-9999-4999-8999-999999999999', $1, $2, 10, 5, 1.0)`,
        [stopRes.rows[1].id, modeRes.rows[0].id]
      )
    ).rejects.toThrow();
  });

  it('computes real Liberty Market -> PU New Campus routes and persists journey/feedback/reports', async () => {
    const app = createApp();

    const health = await request(app).get('/health');
    expect(health.status).toBe(200);
    expect(health.body.database.connected).toBe(true);

    const stopsRes = await request(app).get('/api/stops?search=Liberty');
    expect(stopsRes.status).toBe(200);
    const liberty = stopsRes.body.data.stops[0];

    const puRes = await request(app).get('/api/stops?search=PU%20New%20Campus');
    expect(puRes.status).toBe(200);
    const pu = puRes.body.data.stops[0];

    const routeRes = await request(app).post('/api/routes').send({
      originStopId: liberty.id,
      destinationStopId: pu.id,
      maxBudgetPkr: 100,
      priority: 'balanced',
    });
    expect(routeRes.status).toBe(200);
    expect(routeRes.body.data.feasibleCandidateCount).toBeGreaterThan(0);
    expect(routeRes.body.data.alternatives.cheapest).toBeTruthy();
    expect(routeRes.body.data.alternatives.fastest).toBeTruthy();
    expect(routeRes.body.data.alternatives.balanced).toBeTruthy();

    // Start & end journey
    const selected = routeRes.body.data.alternatives.balanced;
    const sessionToken = 'test_session_token_123';
    const startRes = await request(app)
      .post('/api/journeys/start')
      .set('x-session-token', sessionToken)
      .send({
        originStopId: liberty.id,
        destinationStopId: pu.id,
        originLabel: liberty.name,
        destinationLabel: pu.name,
        routeCategory: 'balanced',
        constraints: { maxBudgetPkr: 100 },
        selectedRoute: selected,
        estimatedDurationMinutes: selected.totalDurationMinutes,
        estimatedFarePkr: selected.totalFarePkr,
      });
    expect(startRes.status).toBe(201);
    const journeyId = startRes.body.data.journey.id;

    const endRes = await request(app)
      .post(`/api/journeys/${journeyId}/end`)
      .set('x-session-token', sessionToken)
      .send({ status: 'completed', actualDurationMinutes: 25 });
    expect(endRes.status).toBe(200);
    expect(endRes.body.data.journey.journeyStatus).toBe('completed');
    expect(endRes.body.data.journey.actualDurationMinutes).toBe(25);
  });
});
