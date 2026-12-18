# MoveSmart Frontend Guide

The frontend is a React 18 + TypeScript + Vite + Tailwind CSS application structured around modular feature directories inside `client/src/`.

## Directory Structure

- `components/common/` — Reusable UI primitives (`Button`, `Badge`, `AlertBanner`, `Skeleton`, `EmptyState`).
- `components/layout/` — `Navbar`, `Footer`, and `AppLayout`.
- `components/planner/` — `StopCombobox` (searchable stop selector + optional GPS lookup) and `JourneyPlannerForm` (React Hook Form + Zod validation).
- `components/routes/` — `RouteComparisonCards`, `RouteDetailsTimeline`, and `JourneyTrackerPanel`.
- `components/map/` — `TransitMap` (Leaflet + OpenStreetMap with dynamic bounds, mode-specific polylines, and schematic geometry disclosures).
- `components/assistant/` — `AiAssistantPanel` (natural-language chat, clarification chips, fallback handling, and planner handoff).
- `components/feedback/` — `FeedbackForm`.
- `components/reports/` — `ReportForm` and `ReportList` (including moderator controls for admin accounts).
- `pages/` — `HomePage`, `PlannerPage`, `AssistantPage`, `JourneysPage`, `ReportsPage`, `AccountPage`.
- `services/api.ts` — Centralized typed HTTP client using `VITE_API_BASE_URL`.
- `hooks/useTransitData.ts` — TanStack Query hooks for caching and synchronization.
- `context/AuthContext.tsx` — Cookie-based authentication state.

## Running Frontend Tests

```powershell
cd client
npm test
```
