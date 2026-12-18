# MoveSmart REST API Documentation

Base URL (local): `http://localhost:5000`

All responses follow a consistent JSON envelope:
- Success: `{ "success": true, "data": { ... } }`
- Error: `{ "success": false, "error": { "code": "...", "message": "...", "details"?: [...] } }`

## Health
- `GET /health` — Returns API status, PostgreSQL connection health, and whether Gemini is configured (never exposes API keys or connection strings).

## Transportation Data
- `GET /api/stops?search=&area=&stopType=&page=1&limit=50` — Paginated active stops.
- `GET /api/stops/nearby?lat=31.51&lng=74.34&limit=3` — Nearest active stops by straight-line Haversine distance with proximity disclaimer.
- `GET /api/modes` — Active transportation modes.
- `GET /api/datasets` — Dataset provenance and freshness metadata.

## Routing
- `POST /api/routes`
  - Body: `{ originStopId, destinationStopId, maxBudgetPkr?, maxDurationMinutes?, maxWalkingDistanceKm?, maxTransfers?, allowedModes?, priority?, arrivalDeadline?, uncertaintyBufferMinutes? }`
  - Returns `{ originStop, destinationStop, sameOriginDestination, alternatives: { cheapest, fastest, balanced }, feasibleCandidateCount, rejectedReasons, excludedByVerifiedClosures, geometryDisclaimer, dataDisclaimer }`.

## AI Assistant
- `POST /api/assistant` (rate limited: 20 req/min)
  - Body: `{ message, clarificationContext? }`
  - Returns `{ status: 'completed' | 'needs_clarification' | 'ai_unavailable', message, explanationSource, extractedConstraints, clarification?, routeResult? }`.

## Journeys & Tracking
- `POST /api/journeys/start` — Starts tracking a selected route (requires authenticated user or `x-session-token`).
- `POST /api/journeys/:id/end` — Completes or cancels a tracked journey (`{ status, actualDurationMinutes? }`).
- `GET /api/journeys` — Lists journeys owned by the signed-in user or matching `x-session-token`.
- `GET /api/journeys/:id` — Fetches single journey with ownership check.

## Feedback
- `POST /api/feedback` — Records observed fare & duration separately from transit schedules.
- `GET /api/feedback` — Lists recent unverified commuter observations.

## Disruption Reports
- `POST /api/reports` (rate limited: 15 req/10 min) — Submits a disruption report (`status: 'pending'`, `verificationStatus: 'unverified'`). Duplicate reports within 4 hours on the same stop/mode/category increment `reportCount`.
- `GET /api/reports?status=&category=` — Lists non-expired active reports.
- `GET /api/reports/:id` — Fetches a single report.
- `PATCH /api/reports/:id/moderate` (**Admin / `x-admin-key` required**) — `{ status: 'verified' | 'rejected', moderationNotes? }`.

## Authentication
- `POST /api/auth/register` — Creates commuter account and sets HTTP-only JWT cookie (`movesmart_token`).
- `POST /api/auth/login` — Authenticates and sets HTTP-only JWT cookie.
- `POST /api/auth/logout` — Clears auth cookie.
- `GET /api/auth/me` — Returns current user profile or `null`.
