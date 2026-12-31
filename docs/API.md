# API Documentation — Work Order Scheduling

Base URL: http://localhost:5000

## Authentication (Prototype)
Role via header: x-role: Dispatcher | Technician | Manager. Technician requests also use x-technician-id (seeded ID). These are demonstration headers, not secure authentication.

## Endpoints

### GET /api/health
Response: { "success": true, "message": "Work Order Scheduling API is running!" }

### GET /api/health/db
Response: { "success": true, "message": "Database connected" }

### GET /api/technicians?skill=&start=&end=
Returns technicians with skills. Optional filters.
Example: GET /api/technicians?skill=Electrical
Response:
{
  "success": true,
  "data": [
    { "id": 1, "name": "Arun Kumar", "is_active": 1, "skills": "Electrical,General" }
  ]
}

### GET /api/work-orders
Returns work orders with required skill name and latest assignment/actual time. Technician role returns orders for the selected x-technician-id.

### POST /api/work-orders (Dispatcher only)
Headers: x-role: Dispatcher, Content-Type: application/json
Body:
{
  "customer_ref": "CUST-005",
  "job_summary": "Fix ceiling fan",
  "required_skill_id": 1,
  "priority": "High",
  "planned_duration_minutes": 60,
  "service_address": "10 Main St"
}
Response 201: { "success": true, "data": { "id": 5 } }

### POST /api/work-orders/:id/assign (Dispatcher only)
Headers: x-role: Dispatcher
Body:
{
  "technician_id": 1,
  "planned_start": "2026-12-31T10:00:00",
  "planned_end": "2026-12-31T11:00:00"
}
Success: { "success": true, "data": { "assignmentId": 15 } }
Errors (400):
- "Technician lacks required skill"
- "Assignment outside technician shift"
- "Overlapping assignment exists for this technician"
- "Cannot assign work order in status: In progress"
- "Time window is shorter than planned duration"

Assigned work can be rescheduled before start; previous assignment is superseded and a RESCHEDULED event preserves the history.

### POST /api/work-orders/:id/start (Technician only)
Headers: x-role: Technician, x-technician-id: 1
No request body. Sets status to In progress and stores actual_start.
Response: { "success": true }

### POST /api/work-orders/:id/complete (Technician only)
Headers: x-role: Technician, x-technician-id: 1
The order must be In progress and belong to that technician.
Body:
{
  "notes": "Fixed the fan",
  "actual_minutes": 55
}
Success: { "success": true }
Error (400): "Completion notes and positive actual_minutes required"

### POST /api/work-orders/:id/cancel (Dispatcher only)
Headers: x-role: Dispatcher
Success: { "success": true }

### GET /api/workload?date=YYYY-MM-DD
Returns per-technician assignments, planned_minutes, planned_utilisation (%).
Example: GET /api/workload?date=2026-12-31

## Business Rules Enforced
- Required skill must match technician's skills
- Inactive technicians cannot be assigned
- planned_start < planned_end
- Assignment must fit inside technician shift (Mon-Fri 09:00-17:00)
- Half-open interval overlap check: newStart < existingEnd AND existingStart < newEnd
- Back-to-back (end == next start) allowed
- Overlap prevented via transaction + FOR UPDATE row locks
- Assignment + schedule_event saved in same transaction
- In-progress work cannot be freely reassigned
- Planned duration and actual_minutes stored separately

### GET /api/dashboard
Overview stats: total, planned, completed, cancelled, inProgress, assigned, activeTechs, totalTechs, avgUtil, totalMinutes

### GET /api/clients
Group work orders by customer_ref with counts (total, planned, completed, cancelled)

### GET /api/alerts
System alerts: unassigned jobs, overloaded technicians (>80% util), in-progress work

### GET /api/reports
Per-technician stats (assignments, completion %, planned/actual min, utilisation) + skill coverage

### GET /api/skills
Skills with technician count and work order count

### GET /api/work-orders/:id/events
Activity timeline (schedule_events rows for the work order)

## Additional Endpoints (Extended UI)

### GET /api/dashboard
Overview stats: total, planned, completed, cancelled, inProgress, assigned, activeTechs, totalTechs, avgUtil, totalMinutes
Response: { success: true, data: { total: 10, planned: 8, completed: 0, cancelled: 1, inProgress: 0, assigned: 1, activeTechs: 4, totalTechs: 4, avgUtil: 3, totalMinutes: 60 } }

### GET /api/clients
Group work orders by customer_ref with counts
Response: { success: true, data: [{ customer_ref: "CUST-001", total_orders: 1, planned: 1, completed: 0, cancelled: 0, addresses: "12 MG Road" }] }

### GET /api/alerts
System alerts: unassigned jobs, overloaded technicians (>80% util), in-progress work
Response: { success: true, data: [{ type: "warning", title: "Unassigned Jobs", message: "8 work order(s) waiting for dispatch" }] }

### GET /api/reports
Per-technician stats (assignments, completion %, planned/actual min, utilisation) + skill coverage
Response: { success: true, data: { techStats: [...], skillStats: [...] } }

### GET /api/skills
Skills with technician count and work order count
Response: { success: true, data: [{ id: 1, name: "Electrical", technician_count: 2, order_count: 3 }] }

### GET /api/schedule/week?start=YYYY-MM-DD
Week view: assignments grouped by day
Response: { success: true, data: { days: ["2026-12-28", ...], byDay: { "2026-12-28": [...] } } }

### GET /api/job-types
Job categories grouped by skill with totals
Response: { success: true, data: [{ id: 1, job_type: "Electrical", total_jobs: 3, total_planned_minutes: 180, qualified_techs: 2 }] }

### GET /api/workflows
Status transition rules + current counts
Response: { success: true, data: { workflows: [...], counts: { Planned: 8, Assigned: 1, ... } } }

### POST /api/technicians (Dispatcher only)
Example JSON:
```json
{"name":"Maya Silva","is_active":true,"skill_ids":[1,4],"start_time":"09:00","end_time":"17:00"}
```
Creates technician, skill references and Mon–Fri shifts transactionally. Response: HTTP 201 with new technician id.
