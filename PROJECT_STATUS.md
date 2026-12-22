# RescueGrid milestone report · 22 December 2026

## Current milestone

Milestone 5 builds on 7458bc1. Migration 005 and the dispatcher dashboard add proximity and time checks, reversible duplicate review, independent ambulance assignments and a casualty resource ledger. The dispatcher confirms a count at verification and assigns one mission per casualty. A seeded Python generator, saved playback with disruptions and matched A/B analytics run separately from the operational queue. All data used here is fictional.

### Evidence

- npm.cmd run setup reused the local PostGIS, Redis and OSRM containers. With TEST_ROADS enabled, npm.cmd run check passed lint, 11 Node test results with no skips, and the Next.js production build.
- Edge exercised all six roles. Exercise 4 branched a saved 30-call run with unit 1 unavailable. Report 17 was merged into 16, restored and merged again. RG-20 finished mission 18 without transport while RG-01 was still active. References 16 and 17 both showed Response in progress, then Closed after the hospital workflow and readiness. Guest retry 19 closed separately. Local screenshots are under .local/previews.
- The initial four-landmark fixture produced identical policy choices. A controlled example now verifies that the nearer unit can have the slower route. With ten call locations and seed 42, a local 500-call replay had 86 differences in ordered unit lists. Two repeated runs matched and three disruptions preserved the tested baseline prefix. These checks do not establish policy superiority.
- An early Edge run hit a scenario service error while the running API had an older matrix definition. Restarting with matching generator and matrix resolved it. Another run matched GPS text in historical cases. The browser test now checks only the live fleet panel.

### Limits and next task

Counts and common equipment requirements are fixed at verification. The 150 m and ten-minute duplicate rule needs labelled precision and recall testing. The simulation uses fixed bases, a single disruption window, synthetic service times and a bounded road extract. Physical devices, full study runs, forecasting and relocation remain outstanding. Next prepare chronological synthetic histories and a demand forecasting baseline for M07.

## Milestone 4

Milestone 4 adds local OSRM routing, road-time ranking and explanations, ETA updates, capability filtering, hospital recommendations, registration and audited overrides. Admin can provision additional simulation resources. Migration 004 adds requirements, capability lists, hospital points and decision snapshots. The local seed has two units and two fictional hospitals.

The central Faisalabad OpenStreetMap extract has 31,420 nodes and 4,509 highway-tagged ways. Public Overpass attempts failed. A single bounded OSM map request succeeded. Route preparation and a repeated setup probe returned 508.9 seconds from Clock Tower to D Ground. Eight Node results passed with TEST_ROADS enabled. A fixture that assumed a single paramedic was corrected. Edge completed the two-unit exercise with hospital decline, acceptance, receipt and a separate no-transport case. Incident 14 preserved RG-20 as recommended, RG-01 as selected and the reason Retain central coverage. Incident 15 selected the recommended RG-01. Both closed.

The road extract and graph stay in ignored local storage. Coverage is limited to the central demo area. No live traffic, full-city validation or physical phone test. Milestone 5 subsequently added duplicate review, multi-unit assignments and repeatable scenario replay.

## Previous milestone

Milestone 3 implements live vehicle tracking and hospital coordination in the six-role simulation. The baseline is GitHub commit c703edc. The original PWA foundation is 5bdf2a4.

## Milestone 3

- The driver starts an explicit foreground GPS watch while on duty. Hiding the page stops the watch. A manual simulation path remains available. The dispatcher sees the latest marker, source, accuracy for GPS and stale warning. A unit without a point newer than 30 seconds is unavailable for a new assignment.
- Assigned drivers progress through acknowledgement, travel, scene arrival, accepted transport and hospital arrival. A crew member can document no transport instead. Only the driver's readiness confirmation releases the unit after completion.
- One linked paramedic requests a resource, responds to rejection by submitting a new referral and records a fictional handover. One fictional hospital manages emergency beds, ICU beds and ventilators and confirms receipt. Capacity must be reconfirmed after 15 minutes. Pending and accepted pre-transport referrals expire after ten minutes.
- Timelines show role and time for each step. The admin audit combines recent events, shift boundaries and published capacity. Guest links remain status-only.
- Migration 003 adds hospitals, referrals, handovers and audit_log. No real service is connected.

### Verification

Repeat setup, lint, production build and seven Node test results passed including the parent test. An Edge assertion verified marker movement between injected GPS positions. Edge exercised all six roles with synthetic coordinates, a decline followed by acceptance and hospital receipt, plus a guest case without transport. The isolated API suite also covered duplicate GPS samples, stale assignment denial, expiry and contention for the last slot. Initial test failures exposed teardown ordering, a misplaced client directive and a selector matching both timeline and current status. These were corrected. An interrupted demonstration case was closed via the documented no-transport flow. Local previews are excluded from Git.

## Milestone 2

- MapLibre GL JS renders pan and zoom controls, an illustrative Faisalabad grid, optional OSM tiles, report pins and simulated unit markers. A coordinate grid is available without WebGL.
- Citizen and guest forms share one-time GPS, manual pins, named test locations, bounded coordinates and a landmark field.
- Guest links carry a random key in the URL fragment. PostgreSQL stores its digest. Anyone holding the link can check the case reference and status for 24 hours. Polling runs every three seconds.
- The dispatcher reviews the pin and details before verification. Only verified cases can receive an assignment. A queue, counters and fleet view update via Socket.IO.
- Drivers start and end shifts and move their simulated marker between test positions. Busy units cannot leave duty. Ending duty clears the marker.
- Migration 002 preserves existing incidents and adds shifts, guest keys, positions and verification metadata. New vehicles start off duty.

### Verification on Windows

The API suite reported six passes including the parent test. The expanded Edge exercise completed twice for citizen and guest reports. The final run also loaded an OSM tile, tested denied location permission and intercepted a guest response after saving. Retrying preserved one incident. PostgreSQL showed the original two histories plus four closed Milestone 2 incidents, all four with a verification event. RG-01 finished off duty with no position. Browser tests use synthetic location data. A test selector with an incorrectly encoded separator was corrected during verification.

## Foundation

One Next.js 16.5.3 App Router application serves all six roles. JavaScript and JSX, React 19.3.1, Tailwind 4.3.5, a JavaScript shadcn configuration and local Button component, Lucide and Motion implement the landing page, responsive themes and original schematic. The manifest, icons, browser install prompt handler and public offline page are in place.

Express 5.3.0 validates requests with Zod and uses Pino for minimal request logs. Passwords are salted with scrypt. Redis 7.4.12 stores expiring sessions. Socket.IO 4.8.4 sends scoped refresh signals after transactions. One demo fleet serves one area. The API verifies the dashboard role and limits records to the citizen or assigned driver. Those routes began as protected shells and received their workflows in Milestone 3.

PostgreSQL 16.15 with PostGIS 3.5 runs in Compose. Migration 001 created users, vehicles, incidents, reports, assignments and events. The runner tracks migrations separately. The seed created one demo user per role and one simulated ambulance RG-01. SQL enforces one active assignment per vehicle. Reports accept manual and GPS points as well as four presets. The end-exercise action frees the unit and preserves history.

## Foundation verification before Milestone 2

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

- Public reporting is simulated. Use synthetic coordinates. The default grid is illustrative. No live agencies, patient data, background dispatch or external notifications.
- A retry key survives in the open form only. Reconnection refreshes the current snapshot. Durable event replay, account provisioning, multi-organization permissions and session hardening remain open. Local credentials and plain HTTP loopback are for demonstration only.
- Physical phone installation, HTTPS, Urdu, GPS interruptions, load tests and the research comparisons have not been verified. GPS tests use browser emulation. No background tracking is promised.
- Limited RAM and C drive space make additional containers expensive. The npm cache is on D. Docker and Windows manage their own storage. ESLint 9.39.5 emitted an end-of-support warning. The current React lint plugin declares support through ESLint 9. Plan a compatible update.
- One transfer reserves one resource. Multi-unit incidents and field testing are pending.

## Project references

[Setup, commands and folder tree](README.md) · [Environment readiness](docs/environment.md) · [Architecture, permissions and state diagrams](docs/architecture/README.md) · [Proposed ERD](docs/database/README.md) · [API endpoints](docs/api/README.md) · [Test procedure](docs/testing/README.md) · [Research](docs/research/README.md) · [Roadmap](ROADMAP.md)
