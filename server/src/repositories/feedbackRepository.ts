import { pool } from '../db/pool.js';

export interface FeedbackRecord {
  id: string;
  journeyId: string | null;
  userId: string | null;
  connectionId: string | null;
  modeId: string;
  modeName: string;
  estimatedFarePkr: number;
  actualFarePkr: number;
  estimatedDurationMinutes: number;
  actualDurationMinutes: number;
  comments: string;
  observationStatus: string;
  createdAt: string;
}

interface FeedbackRow {
  id: string;
  journey_id: string | null;
  user_id: string | null;
  connection_id: string | null;
  mode_id: string;
  mode_name: string;
  estimated_fare_pkr: string;
  actual_fare_pkr: string;
  estimated_duration_minutes: number;
  actual_duration_minutes: number;
  comments: string;
  observation_status: string;
  created_at: Date;
}

function mapFeedback(row: FeedbackRow): FeedbackRecord {
  return {
    id: row.id,
    journeyId: row.journey_id,
    userId: row.user_id,
    connectionId: row.connection_id,
    modeId: row.mode_id,
    modeName: row.mode_name,
    estimatedFarePkr: Number(row.estimated_fare_pkr),
    actualFarePkr: Number(row.actual_fare_pkr),
    estimatedDurationMinutes: row.estimated_duration_minutes,
    actualDurationMinutes: row.actual_duration_minutes,
    comments: row.comments,
    observationStatus: row.observation_status,
    createdAt: row.created_at.toISOString(),
  };
}

export const feedbackRepository = {
  async create(input: {
    journeyId?: string;
    userId?: string | null;
    connectionId?: string;
    modeId: string;
    estimatedFarePkr: number;
    actualFarePkr: number;
    estimatedDurationMinutes: number;
    actualDurationMinutes: number;
    comments: string;
  }): Promise<FeedbackRecord> {
    const res = await pool.query<{ id: string }>(
      `INSERT INTO journey_feedback (
        journey_id, user_id, connection_id, mode_id,
        estimated_fare_pkr, actual_fare_pkr, estimated_duration_minutes, actual_duration_minutes,
        comments, observation_status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'unverified_observation')
      RETURNING id`,
      [
        input.journeyId ?? null,
        input.userId ?? null,
        input.connectionId ?? null,
        input.modeId,
        input.estimatedFarePkr,
        input.actualFarePkr,
        input.estimatedDurationMinutes,
        input.actualDurationMinutes,
        input.comments,
      ]
    );

    const fetched = await pool.query<FeedbackRow>(
      `SELECT f.*, m.name AS mode_name
       FROM journey_feedback f
       INNER JOIN transport_modes m ON m.id = f.mode_id
       WHERE f.id = $1`,
      [res.rows[0].id]
    );
    return mapFeedback(fetched.rows[0]);
  },

  async listRecent(limit = 20): Promise<FeedbackRecord[]> {
    const res = await pool.query<FeedbackRow>(
      `SELECT f.*, m.name AS mode_name
       FROM journey_feedback f
       INNER JOIN transport_modes m ON m.id = f.mode_id
       ORDER BY f.created_at DESC
       LIMIT $1`,
      [limit]
    );
    return res.rows.map(mapFeedback);
  },
};
