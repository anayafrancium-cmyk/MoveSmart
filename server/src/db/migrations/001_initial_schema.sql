-- Migration 001: Initial MoveSmart relational schema (PostgreSQL 15+)

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'commuter' CHECK (role IN ('commuter', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS transport_modes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  color_hex VARCHAR(7) NOT NULL DEFAULT '#147d64',
  is_public_transport BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS transport_stops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(60) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  area VARCHAR(120) NOT NULL,
  latitude NUMERIC(9, 6) NOT NULL CHECK (latitude >= -90 AND latitude <= 90),
  longitude NUMERIC(9, 6) NOT NULL CHECK (longitude >= -180 AND longitude <= 180),
  stop_type VARCHAR(40) NOT NULL CHECK (stop_type IN ('metro_station', 'metrobus_station', 'bus_stop', 'hub', 'landmark')),
  description TEXT NOT NULL DEFAULT '',
  lighting_info VARCHAR(120) NOT NULL DEFAULT 'Unavailable',
  accessibility_info VARCHAR(160) NOT NULL DEFAULT 'Unavailable',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  data_source VARCHAR(120) NOT NULL DEFAULT 'MoveSmart Demonstration Dataset (Unverified)',
  verification_status VARCHAR(30) NOT NULL DEFAULT 'demonstration'
    CHECK (verification_status IN ('verified', 'demonstration', 'community_reported', 'unverified')),
  last_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transport_stops_active ON transport_stops (is_active);
CREATE INDEX IF NOT EXISTS idx_transport_stops_name_lower ON transport_stops (LOWER(name));
CREATE INDEX IF NOT EXISTS idx_transport_stops_area_lower ON transport_stops (LOWER(area));

CREATE TABLE IF NOT EXISTS transport_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_code VARCHAR(80) NOT NULL UNIQUE,
  from_stop_id UUID NOT NULL REFERENCES transport_stops(id) ON DELETE RESTRICT,
  to_stop_id UUID NOT NULL REFERENCES transport_stops(id) ON DELETE RESTRICT,
  mode_id UUID NOT NULL REFERENCES transport_modes(id) ON DELETE RESTRICT,
  route_label VARCHAR(120) NOT NULL DEFAULT '',
  fare_pkr NUMERIC(10, 2) NOT NULL CHECK (fare_pkr >= 0),
  travel_duration_minutes INTEGER NOT NULL CHECK (travel_duration_minutes >= 0),
  waiting_duration_minutes INTEGER NOT NULL DEFAULT 0 CHECK (waiting_duration_minutes >= 0),
  transfer_duration_minutes INTEGER NOT NULL DEFAULT 0 CHECK (transfer_duration_minutes >= 0),
  distance_km NUMERIC(8, 3) NOT NULL CHECK (distance_km >= 0),
  route_geometry JSONB,
  geometry_type VARCHAR(30) NOT NULL DEFAULT 'schematic' CHECK (geometry_type IN ('verified_polyline', 'schematic')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  data_source VARCHAR(120) NOT NULL DEFAULT 'MoveSmart Demonstration Dataset (Illustrative)',
  verification_status VARCHAR(30) NOT NULL DEFAULT 'demonstration'
    CHECK (verification_status IN ('verified', 'demonstration', 'unverified')),
  last_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (from_stop_id <> to_stop_id)
);

CREATE INDEX IF NOT EXISTS idx_connections_from_active ON transport_connections (from_stop_id, is_active);
CREATE INDEX IF NOT EXISTS idx_connections_to_active ON transport_connections (to_stop_id, is_active);
CREATE INDEX IF NOT EXISTS idx_connections_mode ON transport_connections (mode_id);

CREATE TABLE IF NOT EXISTS journeys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  session_token VARCHAR(100),
  origin_stop_id UUID NOT NULL REFERENCES transport_stops(id) ON DELETE RESTRICT,
  destination_stop_id UUID NOT NULL REFERENCES transport_stops(id) ON DELETE RESTRICT,
  origin_label VARCHAR(160) NOT NULL,
  destination_label VARCHAR(160) NOT NULL,
  constraints JSONB NOT NULL DEFAULT '{}'::jsonb,
  selected_route JSONB NOT NULL,
  route_category VARCHAR(30) NOT NULL CHECK (route_category IN ('cheapest', 'fastest', 'balanced')),
  journey_status VARCHAR(30) NOT NULL DEFAULT 'in_progress' CHECK (journey_status IN ('in_progress', 'completed', 'cancelled')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  estimated_duration_minutes INTEGER NOT NULL CHECK (estimated_duration_minutes >= 0),
  actual_duration_minutes INTEGER CHECK (actual_duration_minutes IS NULL OR actual_duration_minutes >= 0),
  estimated_fare_pkr NUMERIC(10, 2) NOT NULL CHECK (estimated_fare_pkr >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_journeys_user ON journeys (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_journeys_session ON journeys (session_token, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_journeys_status ON journeys (journey_status);

CREATE TABLE IF NOT EXISTS journey_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  journey_id UUID REFERENCES journeys(id) ON DELETE SET NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  connection_id UUID REFERENCES transport_connections(id) ON DELETE SET NULL,
  mode_id UUID NOT NULL REFERENCES transport_modes(id) ON DELETE RESTRICT,
  estimated_fare_pkr NUMERIC(10, 2) NOT NULL CHECK (estimated_fare_pkr >= 0),
  actual_fare_pkr NUMERIC(10, 2) NOT NULL CHECK (actual_fare_pkr >= 0),
  estimated_duration_minutes INTEGER NOT NULL CHECK (estimated_duration_minutes >= 0),
  actual_duration_minutes INTEGER NOT NULL CHECK (actual_duration_minutes >= 0),
  comments TEXT NOT NULL DEFAULT '',
  observation_status VARCHAR(30) NOT NULL DEFAULT 'unverified_observation',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_feedback_mode ON journey_feedback (mode_id, created_at DESC);

CREATE TABLE IF NOT EXISTS disruption_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  category VARCHAR(40) NOT NULL
    CHECK (category IN ('service_disruption', 'route_closure', 'unusual_delay', 'crowding', 'accessibility_issue', 'other')),
  description TEXT NOT NULL,
  mode_id UUID REFERENCES transport_modes(id) ON DELETE SET NULL,
  stop_id UUID REFERENCES transport_stops(id) ON DELETE SET NULL,
  latitude NUMERIC(9, 6) CHECK (latitude IS NULL OR (latitude >= -90 AND latitude <= 90)),
  longitude NUMERIC(9, 6) CHECK (longitude IS NULL OR (longitude >= -180 AND longitude <= 180)),
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected', 'expired')),
  verification_status VARCHAR(30) NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified', 'verified', 'rejected')),
  ai_suggested_category VARCHAR(40),
  report_count INTEGER NOT NULL DEFAULT 1 CHECK (report_count >= 1),
  provenance VARCHAR(100) NOT NULL DEFAULT 'community_submission',
  moderated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  moderation_notes TEXT,
  moderated_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_status_expires ON disruption_reports (status, expires_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_mode ON disruption_reports (mode_id);
CREATE INDEX IF NOT EXISTS idx_reports_stop ON disruption_reports (stop_id);

CREATE TABLE IF NOT EXISTS dataset_metadata (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dataset_key VARCHAR(60) NOT NULL UNIQUE,
  title VARCHAR(160) NOT NULL,
  source_description TEXT NOT NULL,
  verification_status VARCHAR(30) NOT NULL,
  notes TEXT NOT NULL,
  last_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
