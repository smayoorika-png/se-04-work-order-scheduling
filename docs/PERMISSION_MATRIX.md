# Permission Matrix

| Endpoint | Dispatcher | Technician | Manager |
|----------|-----------|------------|---------|
| GET /api/technicians | ✅ | ✅ | ✅ |
| GET /api/work-orders | ✅ | ✅ | ✅ |
| POST /api/technicians | ✅ | ❌ | ❌ |
| POST /api/work-orders/:id/start | ❌ | ✅ | ❌ |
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
Role passed via x-role HTTP header and technician identity via x-technician-id. Technician list and start/complete operations use this identity. Headers are user-controlled in this local prototype, not secure authentication; read-only reports remain available without identity verification. Production requires authenticated sessions and server-derived role/ownership.
