# ER Diagram - Work Order Scheduling

## Entities

SKILLS (id PK, name UK)
TECHNICIANS (id PK, name, is_active, created_at)
TECHNICIAN_SKILLS (technician_id PK/FK, skill_id PK/FK)
SHIFTS (id PK, technician_id FK, day_of_week, start_time, end_time)
WORK_ORDERS (id PK, customer_ref, job_summary, required_skill_id FK, priority, planned_duration_minutes, service_address, status, version, created_at)
SCHEDULE_ASSIGNMENTS (id PK, work_order_id FK, technician_id FK, planned_start, planned_end, actual_start, actual_end, actual_minutes, status, notes, version, created_at)
SCHEDULE_EVENTS (id PK, work_order_id FK, assignment_id FK, event_type, payload, created_at)

## Relationships

SKILLS ||--o{ TECHNICIAN_SKILLS : has
TECHNICIANS ||--o{ TECHNICIAN_SKILLS : has
TECHNICIANS ||--o{ SHIFTS : works
SKILLS ||--o{ WORK_ORDERS : requires
WORK_ORDERS ||--o{ SCHEDULE_ASSIGNMENTS : assigned
TECHNICIANS ||--o{ SCHEDULE_ASSIGNMENTS : performs
WORK_ORDERS ||--o{ SCHEDULE_EVENTS : logs

## Indexes
- idx_tech_time on schedule_assignments(technician_id, planned_start, planned_end)
- uq_tech_day on shifts(technician_id, day_of_week)

## Status Enums
- work_orders.status: Planned, Assigned, In progress, Completed, Cancelled
- schedule_assignments.status: Assigned, In progress, Completed, Cancelled
