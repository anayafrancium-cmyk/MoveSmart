# MoveSmart — Multi-Modal Public Transit Planner (Lahore)

MoveSmart is a full-stack, AI-assisted multi-modal public transportation journey planner designed for commuters in Lahore, Pakistan. It combines a deterministic PostgreSQL-backed graph routing engine with Google Gemini for natural-language understanding and grounded route explanations.

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod, Lucide React, Leaflet & React Leaflet (OpenStreetMap).
- **Backend**: Node.js, Express, TypeScript, Zod, `pg` (`node-postgres`), `@google/genai` (Google Gemini SDK), Helmet, Express Rate Limit, JWT (`cookie-parser`, `bcryptjs`).
- **Database**: PostgreSQL 15+ (compatible with PostgreSQL 18 & 19).
- **Testing**: Vitest, Supertest, React Testing Library.

## Quick Start (Windows / PowerShell)

### 1. Install Dependencies
```powershell
npm run install:all
```

### 2. Configure Environment Variables
Copy the `.env.example` templates and fill in your local PostgreSQL password and Gemini API key:
```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```
Edit `server\.env`:
- `DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/movesmart`
- `GEMINI_API_KEY=your_gemini_api_key` (kept strictly on the backend; never place in `client/.env`)
- `GEMINI_MODEL=gemini-3.5-flash-lite`

### 3. Create PostgreSQL Database & Initialize Schema + Demo Data
Create the `movesmart` database in PostgreSQL, then run migrations and idempotent seeding:
```powershell
npm run db:migrate
npm run db:seed
```

### 4. Start Backend and Frontend
```powershell
# Start both concurrently:
npm run dev

# Or separately in two terminals:
npm run dev:server   # http://localhost:5000 (Health: http://localhost:5000/health)
npm run dev:client   # http://localhost:5173
```

### 5. Run Tests
```powershell
npm test
```

## Documentation
- [Architecture Overview](docs/ARCHITECTURE.md)
- [Database Schema & Migrations](docs/DATABASE.md)
- [REST API Reference](docs/API_DOCUMENTATION.md)
- [Frontend Architecture](docs/FRONTEND_GUIDE.md)
- [Data Limitations & Transparency](docs/DATA_LIMITATIONS.md)
