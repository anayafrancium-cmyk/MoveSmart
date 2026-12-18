import { pool } from '../db/pool.js';

export interface DisruptionReportRecord {
  id: string;
  userId: string | null;
  category: string;
  description: string;
  modeId: string | null;
  modeName: string | null;
  modeCode: string | null;
  stopId: string | null;
  stopName: string | null;
  latitude: number | null;
  longitude: number | null;
  status: 'pending' | 'verified' | 'rejected' | 'expired';
  verificationStatus: 'unverified' | 'verified' | 'rejected';
  aiSuggestedCategory: string | null;
  reportCount: number;
  provenance: string;
  moderationNotes: string | null;
  moderatedAt: string | null;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

interface ReportRow {
  id: string;
  user_id: string | null;
  category: string;
  description: string;
  mode_id: string | null;
  mode_name: string | null;
  mode_code: string | null;
  stop_id: string | null;
  stop_name: string | null;
  latitude: string | null;
  longitude: string | null;
  status: 'pending' | 'verified' | 'rejected' | 'expired';
  verification_status: 'unverified' | 'verified' | 'rejected';
  ai_suggested_category: string | null;
  report_count: number;
  provenance: string;
  moderation_notes: string | null;
  moderated_at: Date | null;
  expires_at: Date;
  created_at: Date;
  updated_at: Date;
}

function mapReport(row: ReportRow): DisruptionReportRecord {
  return {
    id: row.id,
    userId: row.user_id,
    category: row.category,
    description: row.description,
    modeId: row.mode_id,
    modeName: row.mode_name,
    modeCode: row.mode_code,
    stopId: row.stop_id,
    stopName: row.stop_name,
    latitude: row.latitude !== null ? Number(row.latitude) : null,
    longitude: row.longitude !== null ? Number(row.longitude) : null,
    status: row.status,
    verificationStatus: row.verification_status,
    aiSuggestedCategory: row.ai_suggested_category,
    reportCount: row.report_count,
    provenance: row.provenance,
    moderationNotes: row.moderation_notes,
    moderatedAt: row.moderated_at ? row.moderated_at.toISOString() : null,
    expiresAt: row.expires_at.toISOString(),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export const reportRepository = {
  async markExpiredReports(): Promise<void> {
    await pool.query(
      `UPDATE disruption_reports
       SET status = 'expired', updated_at = NOW()
       WHERE status IN ('pending', 'verified') AND expires_at <= NOW()`
    );
  },

  async findDuplicateActiveReport(params: {
    category: string;
    modeId?: string;
    stopId?: string;
  }): Promise<{ id: string } | null> {
    if (!params.stopId && !params.modeId) return null;
    const res = await pool.query<{ id: string }>(
      `SELECT id FROM disruption_reports
       WHERE category = $1
         AND status = 'pending'
         AND expires_at > NOW()
         AND ($2::uuid IS NULL OR mode_id = $2)
         AND ($3::uuid IS NULL OR stop_id = $3)
         AND created_at > NOW() - INTERVAL '4 hours'
       LIMIT 1`,
      [params.category, params.modeId ?? null, params.stopId ?? null]
    );
    return res.rows[0] ?? null;
  },

  async incrementReportCount(id: string): Promise<DisruptionReportRecord | null> {
    const res = await pool.query<{ id: string }>(
      `UPDATE disruption_reports
       SET report_count = report_count + 1, updated_at = NOW()
       WHERE id = $1
       RETURNING id`,
      [id]
    );
    if (!res.rows[0]) return null;
    return this.getById(res.rows[0].id);
  },

  async create(input: {
    userId?: string | null;
    category: string;
    description: string;
    modeId?: string;
    stopId?: string;
    latitude?: number;
    longitude?: number;
    aiSuggestedCategory?: string | null;
    expiresAt: Date;
  }): Promise<DisruptionReportRecord> {
    // Always created as pending & unverified regardless of client input
    const res = await pool.query<{ id: string }>(
      `INSERT INTO disruption_reports (
        user_id, category, description, mode_id, stop_id, latitude, longitude,
        status, verification_status, ai_suggested_category, report_count, provenance, expires_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', 'unverified', $8, 1, 'community_submission', $9)
      RETURNING id`,
      [
        input.userId ?? null,
        input.category,
        input.description,
        input.modeId ?? null,
        input.stopId ?? null,
        input.latitude ?? null,
        input.longitude ?? null,
        input.aiSuggestedCategory ?? null,
        input.expiresAt,
      ]
    );
    const created = await this.getById(res.rows[0].id);
    if (!created) throw new Error('Failed to retrieve created report');
    return created;
  },

  async listActive(filters?: { status?: string; category?: string }): Promise<DisruptionReportRecord[]> {
    await this.markExpiredReports();
    const conditions: string[] = ['r.expires_at > NOW()', "r.status <> 'expired'"];
    const values: unknown[] = [];

    if (filters?.status) {
      values.push(filters.status);
      conditions.push(`r.status = $${values.length}`);
    } else {
      conditions.push(`r.status IN ('pending', 'verified')`);
    }

    if (filters?.category) {
      values.push(filters.category);
      conditions.push(`r.category = $${values.length}`);
    }

    const res = await pool.query<ReportRow>(
      `SELECT r.*, m.name AS mode_name, m.code AS mode_code, s.name AS stop_name
       FROM disruption_reports r
       LEFT JOIN transport_modes m ON m.id = r.mode_id
       LEFT JOIN transport_stops s ON s.id = r.stop_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY
         CASE WHEN r.verification_status = 'verified' THEN 0 ELSE 1 END,
         r.created_at DESC
       LIMIT 50`,
      values
    );

    return res.rows.map(mapReport);
  },

  async getById(id: string): Promise<DisruptionReportRecord | null> {
    const res = await pool.query<ReportRow>(
      `SELECT r.*, m.name AS mode_name, m.code AS mode_code, s.name AS stop_name
       FROM disruption_reports r
       LEFT JOIN transport_modes m ON m.id = r.mode_id
       LEFT JOIN transport_stops s ON s.id = r.stop_id
       WHERE r.id = $1`,
      [id]
    );
    return res.rows[0] ? mapReport(res.rows[0]) : null;
  },

  async moderate(
    id: string,
    input: { status: 'verified' | 'rejected'; moderatorId: string | null; moderationNotes?: string }
  ): Promise<DisruptionReportRecord | null> {
    const verificationStatus = input.status === 'verified' ? 'verified' : 'rejected';
    const res = await pool.query<{ id: string }>(
      `UPDATE disruption_reports
       SET status = $1,
           verification_status = $2,
           moderated_by = $3,
           moderation_notes = $4,
           moderated_at = NOW(),
           updated_at = NOW()
       WHERE id = $5
       RETURNING id`,
      [input.status, verificationStatus, input.moderatorId, input.moderationNotes ?? null, id]
    );
    if (!res.rows[0]) return null;
    return this.getById(res.rows[0].id);
  },
};
