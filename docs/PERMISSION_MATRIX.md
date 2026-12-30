# Permission Matrix

| Endpoint | Dispatcher | Technician | Manager |
|----------|-----------|------------|---------|
| GET /api/technicians | ✅ | ✅ | ✅ |
| GET /api/work-orders | ✅ | ✅ | ✅ |
| POST /api/work-orders | ✅ | ❌ | ❌ |
| POST /api/work-orders/:id/assign | ✅ | ❌ | ❌ |
| POST /api/work-orders/:id/complete | ❌ | ✅ | ❌ |
| POST /api/work-orders/:id/cancel | ✅ | ❌ | ❌ |
| GET /api/workload | ✅ | ✅ | ✅ |

## Ownership Rules
- Dispatcher plans, assigns, reschedules, cancels before start
- Technician sees assigned work, records progress/completion
- Manager read-only workloads
- In-progress work cannot be freely reassigned
- Only dispatchers reschedule assigned jobs before start

## Prototype Auth Note
Role passed via x-role HTTP header. Production would use JWT + bcrypt + RBAC middleware.
