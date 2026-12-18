# MoveSmart System Architecture

MoveSmart is a full-stack multi-modal public transportation journey planner built with a strict separation between **deterministic transit computation** (PostgreSQL + Express/TypeScript) and **natural-language assistance** (Google Gemini API).

## Architectural Principles

1. **Backend Authority**: All stop identifiers, coordinates, connection fares, durations, transfers, and route feasibility rules live in PostgreSQL and the backend routing engine.
2. **Grounded AI Integration**: Google Gemini (`@google/genai`) is invoked exclusively on the backend for:
   - Structured intent extraction (`responseMimeType: "application/json"` + `responseSchema` + Zod validation)
   - Explaining already-computed route alternatives
   - Optional disruption report category tagging
   Gemini never produces stop IDs, fares, coordinates, or schedules.
3. **Graceful Degradation**: If `GEMINI_API_KEY` is missing, rate-limited, or returns invalid output, the structured Journey Planner remains 100% functional and the assistant falls back to deterministic summaries.
4. **Honest Data Provenance**: Demonstration records and unverified community submissions are clearly separated from verified agency data.

## High-Level Component Flow

```
React + Vite + Leaflet (client/)
        │  REST/JSON + HTTP-only JWT cookie + session header
        ▼
Express + Zod + RateLimit + Helmet (server/src/app.ts)
  ├── /api/stops, /api/modes        ──► transitRepository ──► PostgreSQL
  ├── /api/routes                   ──► routingService ──► routingEngine.ts
  ├── /api/assistant                ──► assistantService ──► geminiService + stopMatcher + routingService
  ├── /api/journeys/*               ──► journeyRepository ──► PostgreSQL
  ├── /api/feedback                 ──► feedbackRepository ──► PostgreSQL
  ├── /api/reports/*                ──► reportRepository ──► PostgreSQL
  └── /api/auth/*                   ──► authRepository ──► PostgreSQL
```

## Routing Engine & Ranking Methodology

- **Graph Model**: Directed weighted graph built from active `transport_stops` and `transport_connections` (excluding edges blocked by *verified* `route_closure` reports).
- **Candidate Search**: Combines min-fare and min-duration Dijkstra seeds with a cycle-free, hop-bounded (`MAX_HOPS = 7`) and time-bounded (`250ms`) depth-first search with early pruning on budget, duration, and walking distance.
- **Transfer & Waiting Rules**:
  - Staying onboard the same public transit mode and `route_label` across consecutive stops incurs `0` transfer count and `0` intermediate waiting/transfer time.
  - Transitioning between distinct public transport services increments `transferCount` by `1` and applies the incoming connection's `transfer_duration_minutes`.
  - Segment totals (`farePkr`, `totalSegmentDurationMinutes`, `distanceKm`) reconcile identically with route-level totals.
- **Ranking**:
  - **Cheapest**: Minimizes `totalFarePkr` (tie-breakers: duration, transfers, walking).
  - **Fastest**: Minimizes `totalDurationMinutes` (tie-breakers: transfers, fare, walking).
  - **Balanced**: Minimizes a min-max normalized weighted score across fare (`35%`), duration (`40%`), transfers (`15%`), and walking (`10%`). These weights are a heuristic trade-off, not objective truth.
- **Deadline Planning**: Computes `latestDeparture = arrivalDeadline - (totalDurationMinutes + uncertaintyBufferMinutes)` and flags routes as `high_risk` when the buffer pushes departure into the past.
