# Work Order Scheduling & Technician Capacity - SE-04

Neirah Tech Solution SE-04 assessment submission.

**Tech Stack:** React + Vite · Lucide icons · Node.js + Express 5 · MySQL 8.0 · mysql2 · dotenv

## Highlights
- Concurrency-safe scheduling (FOR UPDATE row locks + transaction)
- Skill match, shift containment, half-open interval overlap check
- 13-page enterprise UI (Dashboard, Dispatch Board Gantt, Schedule, Jobs, Technicians, Clients, Reports, Alerts, Skills, Job Types, Workflows, Settings, Help)
- Audit trail via schedule_events
- Role-based access (Dispatcher / Technician / Manager)

## Quick Start

### 1. Database
```sh
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS work_order_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p work_order_db -e "source backend/db/schema.sql"
mysql -u root -p work_order_db -e "source backend/db/seed.sql"
mysql -u root -p work_order_db -e "source backend/db/demo-fixture.sql"
```

Run seed and demo-fixture only once, on a fresh assessment database. The fixture prints the date of the 10:00–11:00 assignment. To reset a disposable demo database, drop and recreate it and rerun the three SQL files. Never drop a database containing real or valuable records.

### 2. Backend
```sh
cd backend
# Copy .env.example to .env and set your local DB_PASSWORD.
npm ci
npm run dev
```

### 3. Frontend
```sh
cd frontend
npm ci
npm run dev
```

Server: http://localhost:5000
Frontend: http://localhost:5173

## Sample Credentials (Prototype)
Role via x-role header:
- Dispatcher - create, assign, cancel
- Technician - select a seeded technician identity (e.g. Arun Kumar, ID 1); start and complete their assigned work
- Manager - read workloads

## Seed Data
- 4 technicians: Arun Kumar (Electrical, General), Priya Sharma (Plumbing, General), Rajesh Patel (HVAC), Divya Nair (Electrical, Plumbing)
- Shifts: Mon-Fri 09:00-17:00
- 4 sample work orders: CUST-001 to CUST-004

## Testing
```sh
cd backend
node --test tests/intervals.test.mjs
node tests/concurrency.mjs
```

Expected concurrency result: exactly one request succeeds, a single assignment/event is persisted, and the rejected order remains Planned. Use a fresh demo database with the API running. The test removes only its own test records.

Frontend checks: `cd frontend && npm ci && npm run build && npm run lint`.

See docs/UI_REFRESH_VALIDATION.md for verification status of this revision.

Manual tests: see docs/TEST_EVIDENCE.md

## Documentation
- docs/API.md
- docs/ER_DIAGRAM.md
- docs/PERMISSION_MATRIX.md
- docs/TEST_EVIDENCE.md

## Business Rules
- Required skill match
- Inactive technician excluded
- planned_start < planned_end
- Shift containment
- Half-open interval overlap: newStart < existingEnd AND existingStart < newEnd
- Back-to-back allowed (end == next start)
- Transaction + FOR UPDATE concurrency control
- Assignment + schedule_event same transaction
- Planned vs actual minutes separate
- Status transitions validated

## Assumptions
- Single timezone (local)
- Shifts Mon-Fri 09:00-17:00
- Role via header (prototype)

## Known Limitations
- Demo role and technician ID headers are user-controlled; this is not production authentication.
- Technician creation supported; editing existing skills/shifts and detailed progress notes remain future work.
- Some secondary reports use all-time totals and fixed 480-minute assumptions; use the dated dispatch board for capacity.
- Full MySQL integration tests for this revision require local verification.
- No pagination on lists
- No WebSocket real-time updates

## AI Assistance Disclosure
AI tools (ChatGPT/Claude) were used for scaffolding, documentation, the UI refresh, and proposed workflow improvements. Frontend build and mock-browser checks and overlap unit tests were run. Review the code and execute MySQL-dependent tests before submission; do not represent unverified tests as passing.

## Dependency Versions
- Node.js 22.12+ (or a supported newer version compatible with Vite 8)
- MySQL 8.0.45
- express ^5.3.0
- mysql2 ^3.27.0
- cors ^2.8.6
- dotenv ^18.0.10
- nodemon ^3.1.14

## 13-Page Enterprise UI

| Page | Purpose |
|------|---------|
| Dashboard | KPI overview, dispatch queue, daily capacity and status breakdown |
| Quick Actions | Dispatcher shortcuts + today's summary |
| Dispatch Board | Gantt timeline + Smart Match assign |
| Schedule | Week calendar view |
| Jobs | Create / list / filter / assign / complete / cancel |
| Technicians | Directory, skills, status, shifts and creation |
| Clients | Grouped by customer_ref |
| Reports | Tech performance + skill coverage |
| Alerts | Live monitoring |
| Skills & Services | Skills with counts |
| Job Types | Categories grouped by skill |
| Workflows | Status transition rules |
| Settings | System info |
| Help & Support | Docs links |

## Demo Video (original revision)
The existing recording predates the UI refresh. Record a new 3–5 minute demonstration after testing locally.
[Watch the FieldOps Demonstration](https://drive.google.com/file/d/1BgZ-W6DNklOq3AvYuXYirwV1QtQ_aeWW/view?usp=sharing)
