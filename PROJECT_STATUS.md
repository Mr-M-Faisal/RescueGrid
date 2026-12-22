# RescueGrid milestone report · 22 December 2026

## Current milestone

The first local dispatch workflow is implemented. It covers part of the weeks 3–4 PWA milestone and brings forward basic assignment and acknowledgement from weeks 5–6. The finalized PWA proposal v2 and the supplied kickoff instructions were available. A separate master development prompt was unavailable.

## What works

One Next.js 16.5.3 App Router application serves all six roles. JavaScript and JSX, React 19.3.1, Tailwind 4.3.5, a JavaScript shadcn configuration and local Button component, Lucide and Motion implement the landing page, responsive themes and original schematic. The manifest, icons, browser install prompt handler and public offline page are in place.

Express 5.3.0 validates requests with Zod and uses Pino for minimal request logs. Passwords are salted with scrypt. Redis 7.4.12 stores expiring sessions. Socket.IO 4.8.4 sends scoped refresh signals after transactions. One demo fleet serves one area. The API verifies the dashboard role and limits records to the citizen or assigned driver. Paramedic, hospital and system admin routes have protected shells only.

PostgreSQL 16.15 with PostGIS 3.5 runs in Compose. Migration 001 created users, vehicles, incidents, reports, assignments and events. The runner tracks migrations separately. The seed created one demo user per role and one simulated ambulance RG-01. SQL enforces one active assignment per vehicle. Reports use four predefined coordinates. The end-exercise action frees the unit and preserves history.

## Verified locally

| Exercise | Evidence |
|---|---|
| Windows setup | Existing Docker Desktop started. Both Compose services healthy. API returned PostGIS 3.5 and Redis PONG. |
| Initialization | Applied migration, repeated seed and verified six roles. Changed readiness to probe TCP after the first startup raced initialization. |
| npm.cmd run check | ESLint passed. Node reported 5 passes, 0 failures including the parent test and four subtests. Next production build succeeded with one worker. |
| API and storage | Temporary PostgreSQL database. Tested wrong password, all six role routes, denial of other roles, other citizen and driver isolation, concurrent report retries, competing reservations, Socket.IO refresh, restart persistence, release and logout. |
| Edge with Playwright Core | Local 1440×940 and 390×844 views, light and dark themes, manifest and offline navigation passed. Three sign-ins completed submission, assignment, acknowledgement, live citizen update, closure and denial of /admin to a driver. |
| Database inspection | Incident 1 recorded all four events in order. No active assignment after closure. |
| Development commands | Started both processes with dev and stopped the supervised process tree with stop. |
| Research | Python generator repeated the same 500 calls with seed 42. FastAPI and ML dependencies were deferred. |

Local previews are under .local/previews and excluded from Git. The browser exercise leaves closed test cases. The automated API tests use disposable databases.

## Limits and next work

- The public page is informational. Reports require demo sign-in. The schematic is illustrative. No live agencies, patient data, road routing, background dispatch or external notifications.
- A retry key survives in the open form only. Reconnection refreshes the current snapshot. Durable event replay, account provisioning, multi-organization permissions and session hardening remain open. Local credentials and plain HTTP loopback are for demonstration only.
- Physical phone installation, HTTPS, Urdu, GPS interruptions, load tests and the research comparisons have not been verified. The current exercise closure is a shortcut pending real shift and handover rules.
- Limited RAM and C drive space make additional containers expensive. The npm cache is on D. Docker and Windows manage their own storage. ESLint 9.39.5 emitted an end-of-support warning. The current React lint plugin declares support through ESLint 9. Plan a compatible update.
- Next milestone should add guest reporting with a private tracking link, selectable location pins and dispatcher verification on a map. Demonstrate two-device recovery without creating a duplicate case. Then add shift-based eligibility, hospital referrals and handover.

## Project references

[Setup, commands and folder tree](README.md) · [Environment readiness](docs/environment.md) · [Architecture, permissions and state diagrams](docs/architecture/README.md) · [Proposed ERD](docs/database/README.md) · [API endpoints](docs/api/README.md) · [Test procedure](docs/testing/README.md) · [Research](docs/research/README.md) · [Roadmap](ROADMAP.md)
