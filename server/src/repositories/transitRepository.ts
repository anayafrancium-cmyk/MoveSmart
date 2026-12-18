import { pool } from '../db/pool.js';
import { GraphEdge, TransportMode, TransportStop, VerificationStatus } from '../types/transit.js';

interface ModeRow {
  id: string;
  code: string;
  name: string;
  description: string;
  color_hex: string;
  is_public_transport: boolean;
  is_active: boolean;
}

interface StopRow {
  id: string;
  code: string;
  name: string;
  area: string;
  latitude: string;
  longitude: string;
  stop_type: TransportStop['stopType'];
  description: string;
  lighting_info: string;
  accessibility_info: string;
  is_active: boolean;
  data_source: string;
  verification_status: VerificationStatus;
  last_verified_at: Date | null;
}

interface EdgeRow {
  id: string;
  connection_code: string;
  from_stop_id: string;
  to_stop_id: string;
  mode_id: string;
  mode_code: string;
  mode_name: string;
  mode_color_hex: string;
  is_public_transport: boolean;
  route_label: string;
  fare_pkr: string;
  travel_duration_minutes: number;
  waiting_duration_minutes: number;
  transfer_duration_minutes: number;
  distance_km: string;
  geometry_type: 'verified_polyline' | 'schematic';
  route_geometry: Array<[number, number]> | null;
  data_source: string;
  verification_status: VerificationStatus;
  last_verified_at: Date | null;
}

function mapMode(row: ModeRow): TransportMode {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    colorHex: row.color_hex,
    isPublicTransport: row.is_public_transport,
    isActive: row.is_active,
  };
}

function mapStop(row: StopRow): TransportStop {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    area: row.area,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    stopType: row.stop_type,
    description: row.description,
    lightingInfo: row.lighting_info,
    accessibilityInfo: row.accessibility_info,
    isActive: row.is_active,
    dataSource: row.data_source,
    verificationStatus: row.verification_status,
    lastVerifiedAt: row.last_verified_at ? row.last_verified_at.toISOString() : null,
  };
}

export const transitRepository = {
  async getActiveModes(): Promise<TransportMode[]> {
    const res = await pool.query<ModeRow>(
      `SELECT id, code, name, description, color_hex, is_public_transport, is_active
       FROM transport_modes
       WHERE is_active = TRUE
       ORDER BY is_public_transport ASC, name ASC`
    );
    return res.rows.map(mapMode);
  },

  async getModeById(id: string): Promise<TransportMode | null> {
    const res = await pool.query<ModeRow>(
      `SELECT id, code, name, description, color_hex, is_public_transport, is_active
       FROM transport_modes WHERE id = $1`,
      [id]
    );
    return res.rows[0] ? mapMode(res.rows[0]) : null;
  },

  async getActiveStops(params: {
    search?: string;
    area?: string;
    stopType?: string;
    page: number;
    limit: number;
  }): Promise<{ stops: TransportStop[]; total: number }> {
    const conditions: string[] = ['is_active = TRUE'];
    const values: unknown[] = [];

    if (params.search) {
      values.push(`%${params.search}%`);
      const idx = values.length;
      conditions.push(`(name ILIKE $${idx} OR area ILIKE $${idx} OR description ILIKE $${idx})`);
    }
    if (params.area) {
      values.push(`%${params.area}%`);
      conditions.push(`area ILIKE $${values.length}`);
    }
    if (params.stopType) {
      values.push(params.stopType);
      conditions.push(`stop_type = $${values.length}`);
    }

    const whereClause = conditions.join(' AND ');

    const countRes = await pool.query<{ total: string }>(
      `SELECT COUNT(*) AS total FROM transport_stops WHERE ${whereClause}`,
      values
    );
    const total = Number(countRes.rows[0]?.total ?? 0);

    const offset = (params.page - 1) * params.limit;
    const dataValues = [...values, params.limit, offset];
    const dataRes = await pool.query<StopRow>(
      `SELECT id, code, name, area, latitude, longitude, stop_type, description,
              lighting_info, accessibility_info, is_active, data_source,
              verification_status, last_verified_at
       FROM transport_stops
       WHERE ${whereClause}
       ORDER BY name ASC
       LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length}`,
      dataValues
    );

    return {
      stops: dataRes.rows.map(mapStop),
      total,
    };
  },

  async getAllActiveStops(): Promise<TransportStop[]> {
    const res = await pool.query<StopRow>(
      `SELECT id, code, name, area, latitude, longitude, stop_type, description,
              lighting_info, accessibility_info, is_active, data_source,
              verification_status, last_verified_at
       FROM transport_stops
       WHERE is_active = TRUE
       ORDER BY name ASC`
    );
    return res.rows.map(mapStop);
  },

  async getStopById(id: string): Promise<TransportStop | null> {
    const res = await pool.query<StopRow>(
      `SELECT id, code, name, area, latitude, longitude, stop_type, description,
              lighting_info, accessibility_info, is_active, data_source,
              verification_status, last_verified_at
       FROM transport_stops
       WHERE id = $1 AND is_active = TRUE`,
      [id]
    );
    return res.rows[0] ? mapStop(res.rows[0]) : null;
  },

  async getActiveConnections(): Promise<GraphEdge[]> {
    const res = await pool.query<EdgeRow>(
      `SELECT c.id, c.connection_code, c.from_stop_id, c.to_stop_id,
              c.mode_id, m.code AS mode_code, m.name AS mode_name, m.color_hex AS mode_color_hex,
              m.is_public_transport, c.route_label, c.fare_pkr,
              c.travel_duration_minutes, c.waiting_duration_minutes, c.transfer_duration_minutes,
              c.distance_km, c.geometry_type, c.route_geometry,
              c.data_source, c.verification_status, c.last_verified_at
       FROM transport_connections c
       INNER JOIN transport_modes m ON m.id = c.mode_id
       INNER JOIN transport_stops fs ON fs.id = c.from_stop_id
       INNER JOIN transport_stops ts ON ts.id = c.to_stop_id
       WHERE c.is_active = TRUE AND m.is_active = TRUE AND fs.is_active = TRUE AND ts.is_active = TRUE`
    );

    return res.rows.map((row) => ({
      id: row.id,
      connectionCode: row.connection_code,
      fromStopId: row.from_stop_id,
      toStopId: row.to_stop_id,
      modeId: row.mode_id,
      modeCode: row.mode_code,
      modeName: row.mode_name,
      modeColorHex: row.mode_color_hex,
      isPublicTransport: row.is_public_transport,
      routeLabel: row.route_label,
      farePkr: Number(row.fare_pkr),
      travelDurationMinutes: row.travel_duration_minutes,
      waitingDurationMinutes: row.waiting_duration_minutes,
      transferDurationMinutes: row.transfer_duration_minutes,
      distanceKm: Number(row.distance_km),
      geometryType: row.geometry_type,
      routeGeometry: row.route_geometry,
      dataSource: row.data_source,
      verificationStatus: row.verification_status,
      lastVerifiedAt: row.last_verified_at ? row.last_verified_at.toISOString() : null,
    }));
  },

  async getDatasetMetadata() {
    const res = await pool.query<{
      dataset_key: string;
      title: string;
      source_description: string;
      verification_status: string;
      notes: string;
      last_updated_at: Date;
    }>(
      `SELECT dataset_key, title, source_description, verification_status, notes, last_updated_at
       FROM dataset_metadata ORDER BY last_updated_at DESC`
    );
    return res.rows.map((r) => ({
      datasetKey: r.dataset_key,
      title: r.title,
      sourceDescription: r.source_description,
      verificationStatus: r.verification_status,
      notes: r.notes,
      lastUpdatedAt: r.last_updated_at.toISOString(),
    }));
  },
};
