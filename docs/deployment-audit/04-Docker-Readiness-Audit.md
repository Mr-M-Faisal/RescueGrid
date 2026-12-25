# 04 · Docker readiness

**The application has a working production Compose stack.** Development Compose supplies infrastructure. These are independent entry points, not a base and overlay. A clean Git checkout still needs provisioned artifacts. See findings R02–R04 and R09–R11.

|Production service|Linux amd64 image observed|Reported local size|Dependencies and checks|
|---|---|---:|---|
|db|postgis/postgis:16-3.5-alpine|724 MB|pg_isready on TCP, durable postgres volume|
|redis|redis:7-alpine|58 MB|authenticated ping, deliberately ephemeral|
|routing|osrm/osrm-backend:v5.25.0|151 MB|read-only graph, process start only|
|api|rescuegrid-api, Node 24 + Python 3.14|1.93 GB|healthy db and redis, routing started, HTTP readiness probes all three|
|web|rescuegrid-web, Node 24|1.67 GB|GET /, no private data in image|
|proxy|nginx:stable-alpine|101 MB|waits for both apps, no own probe|
|migrate|same API image|shared|maintenance profile, explicit one-shot owner task|

Docker reports local logical image sizes. Shared layers and compressed registry transfers differ. Third-party runtime images specify digests in compose.production.yaml. Dockerfile lines 1–40 use moving Node and Python base tags. Pin and periodically refresh after testing. deps uses npm ci with lock, builder compiles Next with hosted flag, runtime prunes dev packages but both apps inherit all production packages. Forecast installs binary-only pinned wheels in a venv and copies the interpreter and venv to Debian bookworm. Import check plus actual forecast passed. API includes scenario.py and replay. No separate FastAPI, simulation, worker or Caddy image required. Local Linux builds reused cache. BuildKit transferred 494.03 kB and 293.22 kB respectively, not full image downloads. .dockerignore starts deny-all, includes narrow source, lock, public, migration and script paths, excludes environment and generated files. New assets need explicit inclusion.

Node user runs both apps and migration. Web build copied with ownership, API root read-only and /tmp tmpfs, caps dropped for both. Infrastructure image startup privileges differ. Verify mounted secret readability as container UID 1000 on Linux, restrict parent directory and avoid broad chmod. Common services use no-new-privileges, unless-stopped and local logs 5m × 3 per service, except routing disables logs. Maintenance is separate. No explicit CPU, memory, PID or tmpfs bounds. Test limits against peak child RSS and Postgres before enforcing. No explicit API drain or extended stop grace. Unhealthy alone does not restart a container. Dependency ordering applies at Compose startup, not guaranteed after daemon restart.

Backend network internal for db, redis, routing, maintenance and API. Edge serves web, API and proxy. Only proxy publishes 443, mapped to loopback 8443 by default, 9448 in audit. Graph, config and TLS are host mounts. Never expose data ports. No need for extra EXPOSE directives. Secrets use local file mounts, not encrypted by Compose. Preserve project name and data volume identity across releases.

scripts/deploy.js expects local tags and pull_policy never, host Node, TLS, graph, Docker Compose, settings and history. It builds both targets, starts dependencies, provisions, brings up app services and refreshes proxy. Test rollback with prior compatible schema. Use a separate pull path before switching to ECR. Keep last known good tags and digests. Verify boot via external probe and SSM after controlled restart. See 13 for measured recreation and limitations.

## Host requirements and traffic

API, frontend, Python, Redis and Postgres execute in containers. Current operator workflow still needs host Node for release and backup, plus Certbot for the recommended HTTPS setup. deploy/aws/setup.sh:29–42 extracts Node to the operator home. Docker-only application execution is feasible, Docker-only administration requires alternate tooling.

|Caller|Destination|Public mapping|
|---|---|---|
|Browser|proxy:443|443, local 8443 or audit 9448|
|ACME|host Certbot:80|validation windows only|
|Proxy|web:3000 and api:4000|none, HTTP and Socket.IO internally|
|API|db:5432, redis:6379, routing:5000|none|
|Migration|db:5432|none|
|API child processes|local subprocess pipes|none|

See 02 for the communication diagram and 03 for the proposed unchanged service topology.
