# MoveSmart PostgreSQL Database Guide

MoveSmart targets PostgreSQL 15+ (tested against PostgreSQL 18; compatible with PostgreSQL 19) using `pg` (`node-postgres`) with strictly parameterized SQL queries and versioned non-destructive migrations.

## Schema Overview

| Table | Purpose | Key Constraints |
|---|---|---|
| `schema_migrations` | Tracks applied SQL migration filenames | `version` PK |
| `users` | Optional commuter & moderator accounts | `email` UNIQUE, `role IN ('commuter', 'admin')` |
| `transport_modes` | Walking, Orange Line, Metrobus, Electric, Feeder, Local | `code` UNIQUE |
| `transport_stops` | Lahore stops/stations with coordinates & context | `code` UNIQUE, lat `[-90, 90]`, lng `[-180, 180]` |
| `transport_connections` | Directed stop-to-stop transit/walk edges | `fare_pkr >= 0`, durations `>= 0`, `distance_km >= 0`, `from_stop_id <> to_stop_id` |
| `journeys` | Tracked user/session journeys with constraints & route JSONB snapshots | `journey_status`, `route_category` checks |
| `journey_feedback` | Post-trip fare/duration observations stored separately from schedules | Non-negative fare/duration checks |
| `disruption_reports` | Community disruption reports with moderation & expiry | `status`, `verification_status`, coordinate bounds |
| `dataset_metadata` | Provenance and freshness notes for loaded datasets | `dataset_key` UNIQUE |

## Running Migrations & Seeds

```powershell
# Apply pending migrations (non-destructive)
npm run db:migrate

# Load or update idempotent Lahore demonstration data
npm run db:seed
```

Both commands use `DATABASE_URL` from `server/.env`. Migrations run inside per-file transactions and skip already applied versions.
