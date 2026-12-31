# Work Order Scheduling & Technician Capacity - SE-04

Neirah Tech Solution SE-04 assessment submission.

**Tech Stack:** React + Vite · Node.js + Express 5 · MySQL 8.0 · mysql2 · dotenv

## Highlights
- Concurrency-safe scheduling (FOR UPDATE row locks + transaction)
- Skill match, shift containment, half-open interval overlap check
- 13-page enterprise UI (Dashboard, Dispatch Board Gantt, Schedule, Jobs, Technicians, Clients, Reports, Alerts, Skills, Job Types, Workflows, Settings, Help)
- Audit trail via schedule_events
- Role-based access (Dispatcher / Technician / Manager)

## Quick Start

### 1. Database
mysql -u root -p -e "CREATE DATABASE IF NOT EXISTS work_order_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p work_order_db -e "source backend/db/schema.sql"
mysql -u root -p work_order_db -e "source backend/db/seed.sql"

### 2. Backend
cd backend
# create .env file with PORT, DB_HOST, DB_USER, DB_PASSWORD, DB_NAME
npm install
npm run dev

### 3. Frontend
cd frontend
npm install
npm run dev

Server: http://localhost:5000
Frontend: http://localhost:5173

## Sample Credentials (Prototype)
Role via x-role header:
- Dispatcher - create, assign, cancel
- Technician - complete jobs
- Manager - read workloads

## Seed Data
- 4 technicians: Arun Kumar (Electrical, General), Priya Sharma (Plumbing, General), Rajesh Patel (HVAC), Divya Nair (Electrical, Plumbing)
- Shifts: Mon-Fri 09:00-17:00
- 4 sample work orders: CUST-001 to CUST-004

## Testing
cd backend
node tests/concurrency.mjs

Expected: PASS: exactly one succeeded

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
- No JWT/bcrypt (prototype)
- No pagination on lists
- No WebSocket real-time updates

## AI Assistance Disclosure
AI tools (ChatGPT/Claude) used for scaffolding, documentation, and review. All code verified, tested, and understood.

## Dependency Versions
- Node.js 20.x
- MySQL 8.0.45
- express ^5.3.0
- mysql2 ^3.27.0
- cors ^2.8.6
- dotenv ^18.0.10
- nodemon ^3.1.14

## 13-Page Enterprise UI

| Page | Purpose |
|------|---------|
| Dashboard | Stat cards, utilisation gauge, status breakdown |
| Quick Actions | Dispatcher shortcuts + today's summary |
| Dispatch Board | Gantt timeline + Smart Match assign |
| Schedule | Week calendar view |
| Jobs | Create / list / filter / assign / complete / cancel |
| Technicians | Directory with skills + status |
| Clients | Grouped by customer_ref |
| Reports | Tech performance + skill coverage |
| Alerts | Live monitoring |
| Skills & Services | Skills with counts |
| Job Types | Categories grouped by skill |
| Workflows | Status transition rules |
| Settings | System info |
| Help & Support | Docs links |

## 🎬 Demo Video
[Watch Demo Video](https://drive.google.com/file/d/1nNK3LuPEh4XZHxCRCjqCriecd5x2O-45/view?usp=sharing)
