import { pool } from '../db/pool.js';

export interface JourneyRecord {
  id: string;
  userId: string | null;
  sessionToken: string | null;
  originStopId: string;
  destinationStopId: string;
  originLabel: string;
  destinationLabel: string;
  constraints: Record<string, unknown>;
  selectedRoute: Record<string, unknown>;
  routeCategory: 'cheapest' | 'fastest' | 'balanced';
  journeyStatus: 'in_progress' | 'completed' | 'cancelled';
  startedAt: string;
  completedAt: string | null;
  estimatedDurationMinutes: number;
  actualDurationMinutes: number | null;
  estimatedFarePkr: number;
  createdAt: string;
}

interface JourneyRow {
  id: string;
  user_id: string | null;
  session_token: string | null;
  origin_stop_id: string;
  destination_stop_id: string;
  origin_label: string;
  destination_label: string;
  constraints: Record<string, unknown>;
  selected_route: Record<string, unknown>;
  route_category: 'cheapest' | 'fastest' | 'balanced';
  journey_status: 'in_progress' | 'completed' | 'cancelled';
  started_at: Date;
  completed_at: Date | null;
  estimated_duration_minutes: number;
  actual_duration_minutes: number | null;
  estimated_fare_pkr: string;
  created_at: Date;
}

function mapJourney(row: JourneyRow): JourneyRecord {
  return {
    id: row.id,
    userId: row.user_id,
    sessionToken: row.session_token,
    originStopId: row.origin_stop_id,
    destinationStopId: row.destination_stop_id,
    originLabel: row.origin_label,
    destinationLabel: row.destination_label,
    constraints: row.constraints ?? {},
    selectedRoute: row.selected_route ?? {},
    routeCategory: row.route_category,
    journeyStatus: row.journey_status,
    startedAt: row.started_at.toISOString(),
    completedAt: row.completed_at ? row.completed_at.toISOString() : null,
    estimatedDurationMinutes: row.estimated_duration_minutes,
    actualDurationMinutes: row.actual_duration_minutes,
    estimatedFarePkr: Number(row.estimated_fare_pkr),
    createdAt: row.created_at.toISOString(),
  };
}

export const journeyRepository = {
  async create(input: {
    userId?: string | null;
    sessionToken?: string | null;
    originStopId: string;
    destinationStopId: string;
    originLabel: string;
    destinationLabel: string;
    constraints: Record<string, unknown>;
    selectedRoute: Record<string, unknown>;
    routeCategory: 'cheapest' | 'fastest' | 'balanced';
    estimatedDurationMinutes: number;
    estimatedFarePkr: number;
  }): Promise<JourneyRecord> {
    const res = await pool.query<JourneyRow>(
      `INSERT INTO journeys (
        user_id, session_token, origin_stop_id, destination_stop_id,
        origin_label, destination_label, constraints, selected_route,
        route_category, journey_status, estimated_duration_minutes, estimated_fare_pkr
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9, 'in_progress', $10, $11)
      RETURNING *`,
      [
        input.userId ?? null,
        input.sessionToken ?? null,
        input.originStopId,
        input.destinationStopId,
        input.originLabel,
        input.destinationLabel,
        JSON.stringify(input.constraints),
        JSON.stringify(input.selectedRoute),
        input.routeCategory,
        input.estimatedDurationMinutes,
        input.estimatedFarePkr,
      ]
    );
    return mapJourney(res.rows[0]);
  },

  async findById(id: string): Promise<JourneyRecord | null> {
    const res = await pool.query<JourneyRow>('SELECT * FROM journeys WHERE id = $1', [id]);
    return res.rows[0] ? mapJourney(res.rows[0]) : null;
  },

  async completeJourney(
    id: string,
    input: { status: 'completed' | 'cancelled'; actualDurationMinutes: number }
  ): Promise<JourneyRecord | null> {
    const res = await pool.query<JourneyRow>(
      `UPDATE journeys
       SET journey_status = $1,
           completed_at = NOW(),
           actual_duration_minutes = $2
       WHERE id = $3
       RETURNING *`,
      [input.status, input.actualDurationMinutes, id]
    );
    return res.rows[0] ? mapJourney(res.rows[0]) : null;
  },

  async listForOwner(owner: { userId?: string | null; sessionToken?: string | null }): Promise<JourneyRecord[]> {
    if (owner.userId) {
      const res = await pool.query<JourneyRow>(
        `SELECT * FROM journeys
         WHERE user_id = $1 OR ($2::varchar IS NOT NULL AND session_token = $2 AND user_id IS NULL)
         ORDER BY created_at DESC
         LIMIT 50`,
        [owner.userId, owner.sessionToken ?? null]
      );
      return res.rows.map(mapJourney);
    }

    if (owner.sessionToken) {
      const res = await pool.query<JourneyRow>(
        `SELECT * FROM journeys
         WHERE session_token = $1 AND user_id IS NULL
         ORDER BY created_at DESC
         LIMIT 50`,
        [owner.sessionToken]
      );
      return res.rows.map(mapJourney);
    }

    return [];
  },
};
