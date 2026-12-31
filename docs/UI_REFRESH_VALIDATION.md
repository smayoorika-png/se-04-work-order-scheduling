# UI refresh — verification and demonstration

## Verified in the refresh environment

| Test | Preconditions / action | Expected | Actual | Result |
|---|---|---|---|---|
| Build | npm ci; npm run build in frontend | Production bundle generated | Generated without build errors | PASS |
| Overlap unit tests | node --test tests/intervals.test.mjs | True overlap rejected, exact boundary permitted, containment detected | 3 tests passed | PASS |
| UI smoke | Open React app with intercepted test API responses, desktop viewport | Dashboard, work order list and dispatch board render | Screens rendered without runtime JS errors | PASS (mock API) |
| UI eligibility | Open order assignment; one available and one conflicting technician | Conflicting technician disabled; eligible choice can submit | Disabled candidate and simulated successful assignment observed | PASS (mock API) |
| Create form and navigation | Open new order form; switch to 390px mobile viewport | Form renders; mobile menu navigates | Observed both | PASS (mock API) |
| Backend syntax | node --check src/server.js and schedulingService.js | JavaScript parses | No syntax errors | PASS |

## Pending MySQL-backed acceptance checks

No MySQL server was available in the refresh environment. Do not mark any of these as PASS until reproduced locally.

| ID | Preconditions | Input/action | Expected result | Actual / result |
|---|---|---|---|---|
| R01 | Seed + fixture; API running | Run concurrency.mjs | 1 winner, loser Planned, only one assignment/event | Pending |
| R02 | Arun 10:00–11:00 | Assign another electrical job 10:30–11:30 | Rejected; no DB change | Pending |
| R03 | Arun 10:00–11:00 | Assign 11:00–11:30 electrical job | Accepted | Pending |
| R04 | Arun electrical; Plumbing job | Assign directly by API to Arun | Rejected | Pending |
| R05 | Shift 09:00–17:00 | Assign 16:30–17:30 | Rejected | Pending |
| R06 | Assigned order | Reschedule; inspect assignments + events | Old planned slot released, RESCHEDULED event | Pending |
| R07 | Assigned order | Switch to assigned technician; start, complete with blank notes, then valid notes and minutes | Start recorded; blank rejected; actual time persisted | Pending |
| R08 | In progress order | Dispatcher attempts cancellation/reschedule | Rejected; state unchanged | Pending |
| R09 | Assigned order | Cancel before start | Capacity released | Pending |
| R10 | Technician role and wrong technician ID | Attempt to complete another technician's work | Rejected; no DB change | Pending |
| R11 | Dispatcher | Create technician with skills and valid weekday shift | Technician, tags and 5 shifts persisted | Pending |

For each mutation, compare order status, assignment rows and event rows before and after. For concurrency, assert both HTTP results and persisted rows via the updated test script. Existing historical documentation is not proof of results for this revision.

## Recommended 3–5 minute recording

1. Open Overview, explain pending queue and daily technician capacity.
2. Create a work order and show the dispatch board's unassigned queue.
3. Select the fixture date and test Arun at 10:30, then exact endpoint 11:00.
4. Assign the eligible job, show its timeline and event history. Cancel an assigned job and show released capacity.
5. Switch to the assigned technician identity, start a different job, demonstrate validation and complete with notes and actual minutes.
6. Briefly show concurrency test and the ER/permissions documentation.

## Design and known limitations

The redesign keeps React, Vite, Express and MySQL; no replacement backend or fake records are used in the live application. UI smoke checks used explicit test fixtures only. The role selector and identity headers are for demonstration, not real authentication. Existing technician editing, granular progress notes, and production security are incomplete. The newest recording must reflect the new UI. Review each change before presenting it.

## Local verification - 31 December 2026

- MySQL connection: PASS
- Interval unit tests: 3/3 PASS
- Concurrency test: PASS
- Work order database persistence: verified
- Remaining acceptance scenarios: verify manually

