# 02 · Current architecture and scope

One root package.json and package-lock.json, apps/web and apps/api, shared packages/contracts, database migrations, services/ai and services/simulation, scripts and tests. No separate package install per app. Local Node 24.21.0, npm 11.19, engine minimum 22.13. Versions below are resolved or observed. See 04 for image sizes.

```mermaid
flowchart LR
  P[One six-role PWA] -->|HTTPS| N[Nginx]
  N -->|pages| W[Next]
  N -->|API and Socket.IO| A[Express]
  A -->|records and outbox| D[(PostGIS)]
  A -->|session and rate keys| R[(Redis)]
  A --> O[OSRM CH]
  A -->|child| F[Forecast]
  A -->|child and JS| S[Simulation]
  P -. optional raster tiles .-> T[OpenStreetMap]
```

|Service / implementation|Technology / port|Build and startup|Depends on / persistence|Health|Container / readiness|
|---|---|---|---|---|---|
|Web implemented|Next 16.5.3, React 19.3.1, Tailwind 4.3.5, MapLibre 5.24.2 / 3000|Dockerfile target web, npm run build, next start apps/web -H 0.0.0.0|shared contracts, browser API / ephemeral|GET /|yes, local production pass|
|API and realtime implemented|Node 24.24.0, Express 5.3.0, Socket.IO 4.8.4 / 4000|target api, node apps/api/index.js|pg 8.23.1, redis client 6.4.0, routing / no local records|/health and /health/ready|yes, local production pass|
|SQL implemented|Postgres 16.15 PostGIS 3.5.7 / 5432|vendor image, postgres|owner secret / named volume|pg_isready|yes, recovery gaps|
|Session store implemented|Redis 7.4.12 / 6379|vendor image, redis-server from protected stdin|cache secret / volatile|PING|yes, restart loses sessions|
|Routing implemented|OSRM 5.25.0 / 5000|vendor, osrm-routed --algorithm ch --threads 2 /data/city.osrm|preprocessed read-only graph|API matrix check|yes, limited area|
|Proxy implemented|Nginx 1.30.9 / 443|vendor entrypoint, template|apps, host TLS|external probe|yes, public DNS unverified|
|Provisioning implemented|Node / none|api target, node scripts/provision.js|DB and secrets / schema|exit code|one-shot tested|
|Demand implemented|Python 3.14.11 scikit-learn 1.10.0 / none|api target, venv Python services/ai/demand.py|CPU / DB snapshots|job outcome|embedded, synthetic|
|Exercises implemented|Python + JS / none|api target, python -B services/simulation/scenario.py plus replay.js|OSRM or saved inputs / exercises|job outcome|embedded, bounded scenario|
|Timers implemented|Node / none|start with API|SQL notifications and referrals|no dedicated check|in-process|
|Research stub only|FastAPI >=0.115,<1 with Uvicorn >=0.34,<1 / default 8000|optional uvicorn services.ai.main:app|separate research dependencies / none|/health, model_loaded false|not a deployment dependency|

Local compose.yaml publishes loopback 5432, 6379 and routing 5050. Node and Next run on host in development. Secure test mode combines them on 3443. Production uses separate services. No BullMQ, Google OR-Tools, required third-party geocoder, native app, real SMS delivery, deployed FastAPI predictor or autonomous dispatch.

## Functional boundaries

See 13 for test status. Citizen reports and receipt lookup, verification, assignment with human review, resource reservations, referral and handover, multi-casualty missions, duplicate review, repositioning and report exports are implemented. Matching, geographic impact, disruption replay and dispatch are algorithmic. Demand uses a fitted model on fictional histories. Duplicate classification on nine labelled pairs returned 0.75 precision and 0.60 recall, while 1,000 synthetic pair decisions matched the reference. Agreement with a rule does not establish real-world accuracy. Preserve operator review.

## Web and API execution

App Router prerenders root, manifest and missing-page shell. [role]/page.jsx dynamically selects login, report, track or known roles, with client Workspace and browser-only effects. No authorization middleware at page level. Express rechecks role and resource scope. Webpack build produced 27 JS chunks totaling 2,377,460 bytes, largest 1,035,118 bytes before compression, not first-load size. MapLibre loads dynamically, relies on WebGL and has a grid fallback. No separate 3D engine, external font service or image optimizer dependency needed for startup. Evaluate Next standalone with monorepo tracing, public and static copy, dynamic role and map tests before changing packaging.

Hosted API establishes canonical origin and one proxy hop, connects Redis before listening, applies no-store, CORS, logging and JSON size controls, then public and authenticated routes with Zod validation and error handling. PostgreSQL is pooled. No file upload endpoint or production development server required. /health is shallow, readiness queries PostGIS, account_access, Redis and an OSRM matrix. Forecast is not probed. Database outages can leave the shell visible.

## Live data

apps/api/index.js:152–176 authenticates socket.handshake.auth.token, joins user and hashed session plus dispatch, hospital ID, inventory or audit as appropriate. No organization, incident or vehicle broadcast rooms and no Redis adapter. One server is intentional. Socket.IO defaults supply heartbeat and reconnection, no custom heartbeat interval. Browser snapshots refresh after events, periodically and on visibility recovery. Revalidate sockets every 30 seconds, disconnect on revocation. A server disconnect may require explicit sign-in. Retry by stable request identity and refresh authoritative state, never count socket delivery as durable.

Shift-bound timestamped locations live in PostgreSQL, with freshness and ordering checks. mission.jsx stops tracking when hidden, reports accuracy, and clears the watch. No background GPS guarantee. recovery.js retries unread SQL notifications with locked batches up to 500 and 15-second rescheduling. coordination.js expires referrals. Timers return with the API. No persistent Redis jobs, GPS records, simulation events or mission truth. No independent dead-letter worker or drain procedure.

## Research, routing and maps

services/ai/demand.py fits histogram gradient boosting and compares weekly averages on 11 synthetic weeks split 8/2/1, using lagged counts. apps/api/demand.js allows one active training job per process, reuses matching request IDs and rejects conflicting work. CPU threads capped, 60 s subprocess budget. Saved predictions remain readable without training. No pretrained model required. Optional offline archives are excluded from Git. Pinned numpy 2.5.5, scipy 1.18.1, joblib 1.6.0, cloudpickle 3.1.3, narwhals 2.31.0 and threadpoolctl 3.8.0 use binary wheels. Keep on demand. Benchmark offline artifact inference only if repeated retraining becomes material.

scripts/routing.js prepares a small Faisalabad bounding box (73.064,31.401 to 73.137,31.446), car profile, extract and contract with two threads. Windows curl.exe preparation is unsuitable as-is on Linux. Stage the licensed prepared graph separately, pin checksum and OSRM version and verify coordinates. Private /route and /table use timeouts around 1.5 and 3 s. Straight distances and frozen fixtures are comparisons, never promise road ETA in a failure. Allow manual review and unavailable ETA. Tiles are optional, distinct from route computation. See 09.

Exercises use two to four fixed bases, 2–500 calls, competing missions, shortage, delay, closure and unit outage, seeded history and saved replay. Rehearsals illustrate vehicle journeys and transfer. There is no arbitrary hospital count, evolving bed simulator or live virtual fleet broadcast. FIFO-style availability calculations are separate from actual duty and inventory changes. Keep research staff-triggered. Disable visitor access. Add concurrency and storage quotas before wider use.
