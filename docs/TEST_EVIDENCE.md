
## Additional Tests (UI/UX)

| Test ID | Precondition | Action | Expected | Pass/Fail |
|---------|--------------|--------|----------|-----------|
| TC-10 | Backend running | GET /api/dashboard | Returns stats object | PASS |
| TC-11 | Work orders exist | GET /api/clients | Groups by customer_ref | PASS |
| TC-12 | Unassigned jobs exist | GET /api/alerts | Warning alert returned | PASS |
| TC-13 | Assignments exist | GET /api/reports | Per-tech stats + skill coverage | PASS |
| TC-14 | Assigned WO | GET /api/work-orders/:id/events | Returns event timeline | PASS |
| TC-15 | Planned WO | GET /api/work-orders | Includes unassigned_reason | PASS |
