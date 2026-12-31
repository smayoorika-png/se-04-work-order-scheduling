
## Additional Tests (UI/UX)

| Test ID | Precondition | Action | Expected | Pass/Fail |
|---------|--------------|--------|----------|-----------|
| TC-10 | Backend running | GET /api/dashboard | Returns stats object | PASS |
| TC-11 | Work orders exist | GET /api/clients | Groups by customer_ref | PASS |
| TC-12 | Unassigned jobs exist | GET /api/alerts | Warning alert returned | PASS |
| TC-13 | Assignments exist | GET /api/reports | Per-tech stats + skill coverage | PASS |
| TC-14 | Assigned WO | GET /api/work-orders/:id/events | Returns event timeline | PASS |
| TC-15 | Planned WO | GET /api/work-orders | Includes unassigned_reason | PASS |

## Requirement-to-Test Mapping

| PDF Requirement | Test IDs |
|---|---|
| Two simultaneous overlapping assignments cannot both succeed | TC-05 |
| Back-to-back where end equals next start permitted | TC-02 |
| Outside-shift assignment rejected | TC-04 |
| Technician without required skill excluded / cannot be forced via API | TC-03 |
| Cancelled orders free time slots | TC-09 |
| Completed work orders preserve actual duration | TC-07 |
| Completion requires notes + actual minutes | TC-06 |
| Role-based authorization enforced | TC-08 |
| Half-open interval overlap check | TC-01 (overlap), TC-02 (boundary) |
| Unassigned jobs explain why no tech qualifies | TC-15 |
| Activity history / audit trail preserved | TC-14 |
| Dashboard stats accurate | TC-10 |
| Clients grouped correctly | TC-11 |
| Alerts reflect live state | TC-12 |
| Reports include per-tech + skill stats | TC-13 |

## Overlap Algorithm Rationale

Half-open intervals: each assignment occupies [planned_start, planned_end) — start inclusive, end exclusive.

**Overlap condition:** 
ewStart < existingEnd && existingStart < newEnd

**Boundary case (back-to-back):** existing = 10:00–11:00, new = 11:00–12:00
- 11:00 < 11:00 → **false** (no overlap) ✅
- 10:00 < 12:00 → true
- Overall: false → **assignment allowed**

**True overlap:** existing = 10:00–11:00, new = 10:30–11:30
- 10:30 < 11:00 → true
- 10:00 < 11:30 → true
- Overall: true → **assignment rejected** ✅

**Concurrency safety:** The overlap query runs inside a MySQL transaction with FOR UPDATE row locks on both work_orders and 	echnicians. Two simultaneous requests serialize at the lock — one wins, the other rolls back cleanly.

## Manual vs Automated Tests

| Type | Test ID | Command / Method |
|---|---|---|
| Automated | TC-05 | cd backend && node tests/concurrency.mjs → PASS: exactly one succeeded |
| Manual (UI) | TC-01, TC-02, TC-03 | Jobs → Assign Smart Match → time select |
| Manual (API) | TC-04, TC-06, TC-07, TC-08 | PowerShell Invoke-RestMethod |
| Manual (UI) | TC-09, TC-14, TC-15 | Jobs page: Cancel, History button, yellow banner |

## Known Failed / Unfinished Tests

Historical evidence above refers to the original revision and is not a claim that it passed again after the UI refresh. See UI_REFRESH_VALIDATION.md. Re-run live database and API tests on the updated code and record actual results before submission.
