# 15 · Disaster recovery and observability

Single host, AZ and database volume mean one failure can interrupt all coordination. Suitable for a supervised fictional demo after gates. **Unsuitable for real emergency operations.** Proposed targets RPO 24 hours, RTO 2 hours, to be validated by a timed replacement drill. Current local-only backups cannot promise either after host loss.

## Failure matrix

|Failure|Observation or expected behavior|Recovery action|
|---|---|---|
|EC2 or Docker restart|Inferred unless-stopped will restart previously running services. Dependency health order may differ. Redis state lost.|Check data mount before Docker, IP, time, TLS, service states, readiness, mission and sign-in. Use controlled Compose reconciliation if required.|
|Web stop|Observed root 502 and API health 200|Restore web, wait healthy, verify role assets and reconnect.|
|API stop|Observed root 200 and API health 502|Restore API, watch DB and Redis, verify sockets, retry ambiguous writes by existing identifiers.|
|DB stop|Observed liveness 200, readiness 503, authenticated dashboard 503. All 200 after start.|Restore or reattach correct volume, verify migrations and integrity. Never initialize over unexpected empty mount.|
|Redis stop|Observed 200/503/503. After start 200/200/401 with old token.|Reauthenticate. Rate counters reset. SQL remains authoritative. Never restore old sessions to recover a mission.|
|Routing stop|Observed 200/503/200 on health, readiness, admin dashboard. All 200 after restart.|Check graph version, permissions and matrix. Use manual fallback with unavailable ETA. New releases can stall awaiting healthy API.|
|Forecast unavailable|Inferred subprocess error prevents new forecast. Readiness does not test Python.|Show failure, use recorded outputs with timestamps or manual planning. Verify dependencies and run a controlled forecast.|
|Network loss|One-minute browser disconnect exercised stale state and recovery.|Pause location-dependent decisions. Reconnect, verify authoritative shift and assignment, avoid duplicate resubmission.|
|Disk pressure|Inferred DB writes, logs, temporary files and backups can fail.|Freeze research and writes as needed. Expand approved storage, verify WAL, mounts and DB. No blind volume or container cleanup.|
|Failed release|Previous verified tags may be available locally, no automatic rollback.|Hold writes, inspect health by tier, switch to compatible prior digest and matching proxy/graph, retest.|
|Migration failure|Transactional advisory lock and rollback protect normal SQL failures.|Stop rollout, inspect ledger and locks, test repair against clone. Do not edit applied SQL or assume down migrations.|

Tested dependency stops were isolated and serial. No live host reboot or production incident was induced. Probe triples above are /api/health, /api/health/ready and an authenticated administrator dashboard.

## Recovery drill

1. Declare downtime, stop changes, identify incident, last successful release, last verified backup and data loss window. Preserve current volume and audit evidence. Confirm restore approval and decide whether recovery can be non-destructive.
2. Recover a matching Ubuntu amd64 host with minimal instance role, SSM, encrypted disk and network guardrails. Attach a **copy** of a consistent snapshot in the correct AZ or restore a new volume. Confirm actual Docker volume mount, ownership, database major version and free space before startup. Never attach one writable PGDATA twice.
3. Retrieve approved secrets and configuration from separate escrow, reissue TLS as needed. Restore graph and image pair from verified release manifest. If credentials were lost, use controlled privileged recovery and rotate database role, cache and application files together. Do not reset unrelated data or rely on the original bootstrap file to update an existing password.
4. If snapshot is unavailable, initialize a separate matching PostGIS cluster, verify downloaded dump hash against trusted manifest, create a fresh template0 database and restore with pg_restore in one transaction without owner or ACL. Re-establish roles and grants appropriate to that exact schema. Check extension, migration names, foreign keys, five control counts, spatial query, audit history, scoped login and sample mission. Do not run new schema code against an unverified restore.
5. Start Redis empty, routing, then API, web and proxy. Verify TLS, negative role tests, referral, socket reauthentication, readiness and backlog recovery. Reassociate stable address or cut DNS only after checks. Keep old volume and record recovery time and actual data loss. Coordinate unresolved duplicate actions before accepting writes.
6. For incompatible migrations, prefer a tested forward fix. Restoring an older DB may discard later records. Reconcile differences and seek explicit approval before cutover. Rehearse quarterly host replacement plus monthly logical restore and pre-demo check.

## Monitoring plan

CloudPulse capabilities and access were not provided. Confirm supported metrics, collection method, retention, region, security controls and alert transport before installing anything. Use it for verified host or external uptime checks only. CloudWatch basic instance metrics cover CPU, network and status. Add an agent for RAM and filesystem if needed. Docker health and local structured logs supply service context. Provide a private aggregate exporter or synthetic probes for missing application measures. Do not expose monitoring ports publicly.

|Signal and collection|Starting alert policy, tune after baseline|
|---|---|
|EC2 status, CPU and credit balance|Any failed status twice, CPU above 75% for 10 min, credit balance under 20 and falling or surplus charges|
|RAM, filesystem, network|RAM above 80% for 10 min, disk above 75% warning or 85% urgent, unexpected 3× traffic increase|
|Container and HTTPS|Any repeated unhealthy status, 3 restarts in 10 min, root or readiness fails twice at 60 s, certificate below 21 days|
|API, Socket.IO and GPS|5xx over 2% with adequate volume, ordinary p95 above 1 s for 5 min, failed authenticated socket heartbeat twice, reconnect spike or stale active units above baseline|
|PostgreSQL and Redis|Connection wait, pool saturation, weekly storage growth above 20%, missed ping, rejected writes or memory above 75% of tested budget|
|Forecast and routing|Job failure or duration above 45 s, matrix errors twice, repeated route timeouts or fallback surge|
|Backups and releases|Immediate backup failure, last verified copy older than 26 h, restore drill missed, deployment health deadline exceeded|

Keep logs aggregate and redacted. Never export coordinates, free text, receipts, tokens, login details, names, full query strings or medical records. Alert owner through a verified channel with service, time, severity and recovery document only. Test alert receipt before opening access.
