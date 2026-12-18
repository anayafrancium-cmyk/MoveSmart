# MoveSmart Data Limitations & Transparency Statement

MoveSmart is built to demonstrate multi-modal public transit journey planning in Lahore, Pakistan. To maintain strict engineering honesty, the following limitations apply to the current dataset:

## 1. Demonstration Dataset Only
- The 18 stops and 52 directed connections seeded in PostgreSQL (`server/src/db/seeds/seedData.ts`) are **illustrative demonstration records**, not official Punjab Mass Transit Authority (PMA) or Lahore Transport Company (LTC) feeds.
- Fares (PKR), travel durations, waiting intervals, and transfer durations are estimated demonstration values designed to showcase multi-modal trade-offs (Cheapest vs. Fastest vs. Balanced). They must not be treated as official fare tariffs or guaranteed timetables.

## 2. No Live Vehicle Tracking or Real-Time Feeds
- MoveSmart does not connect to live GPS transponders on Metrobus, Orange Line trains, or buses.
- Estimated arrival times and latest recommended departure times are calculated strictly from static demonstration edge durations plus user-configured uncertainty buffers.

## 3. Schematic Map Geometry
- Where exact road/rail polylines are unavailable (`route_geometry IS NULL`, `geometry_type = 'schematic'`), the Leaflet map draws straight-line schematic connections between stop coordinates and discloses this limitation directly above the map.

## 4. Proximity & Accessibility Caveats
- When a user clicks "Use my location", nearby stops are ranked by straight-line Haversine distance from stored coordinates. Straight-line proximity does not guarantee pedestrian walkways, crosswalks, or safe crossings.
- Stop lighting and accessibility fields display `"Unavailable"` wherever verified information does not exist. MoveSmart never generates neighbourhood safety ratings or safety guarantees.

## 5. Community Reports & Feedback Isolation
- Newly submitted disruption reports default to `status = 'pending'` and `verification_status = 'unverified'` and expire after 24 hours.
- Unverified reports never automatically block transit connections; only moderator-verified `route_closure` reports exclude affected edges.
- Post-trip fare and duration feedback (`journey_feedback`) is stored in a separate observations table and never overwrites curated transit records.

## Replacing Demonstration Data with Official Data
- Because the routing engine operates purely on `transport_stops`, `transport_connections`, and `transport_modes`, official GTFS or PMA datasets can replace the demonstration records via database migrations/imports without changing routing engine code.
