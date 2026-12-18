# MoveSmart Production Deployment Guide

MoveSmart is structured for separated or unified cloud deployment:

## Recommended Stack (Railway / Render + Vercel)

### Option A: Railway (API + Managed PostgreSQL + Frontend)
1. Provision a PostgreSQL service in Railway.
2. Deploy `server/` with:
   - Build command: `npm install && npm run build`
   - Start command: `npm run db:migrate && npm run db:seed && npm start`
   - Environment variables: `NODE_ENV=production`, `DATABASE_URL`, `CLIENT_ORIGIN=https://<your-frontend-domain>`, `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.5-flash-lite`, `JWT_SECRET` (16+ chars), `ADMIN_API_KEY`.
3. Deploy `client/` (or Vercel with `client/vercel.json`) with:
   - Build command: `npm install && npm run build`
   - Output directory: `dist`
   - Environment variable: `VITE_API_BASE_URL=https://<your-api-domain>/api`

### Option B: Render Blueprint
Use the root `render.yaml` to provision `movesmart-db` (PostgreSQL) and `movesmart-api` automatically, then deploy `client/` to Vercel or Netlify with `VITE_API_BASE_URL` pointing to your Render API URL and set `CLIENT_ORIGIN` on Render to your frontend URL.

### Post-Deployment Verification Checklist
1. `GET https://<api-domain>/health` returns HTTP `200` with `"database": { "connected": true }` and `"ai": { "configured": true }`.
2. `GET https://<api-domain>/api/stops` returns the 18 seeded Lahore stops.
3. Frontend loads without CORS or mixed-content errors and renders Leaflet map tiles over HTTPS.
4. Planner computes Cheapest, Fastest, and Balanced routes; AI Assistant handles queries and clarifications.
