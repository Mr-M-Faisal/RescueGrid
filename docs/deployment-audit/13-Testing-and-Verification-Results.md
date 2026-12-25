# 13 · Verification ledger

24 December 2026, Windows PowerShell, main 3472ffa. Reviewed AGENTS.md, README.md, PROJECT_STATUS.md, ROADMAP.md, repository docs, lock, tracked sources, deployment assets, SQL and test harnesses. Evidence below was generated locally with fictional data. No real agencies, AWS account, public deployment, trust store changes or live application migrations. This is a fresh audit, not a transcription of milestone results.

## Isolation and reproduction

Used an ignored tracked-file snapshot under .local/ec2-audit-3472 with shared dependency and Python environment references, a local test CA/certificate, existing road files and separately generated hosted secrets. Used harness-owned random databases for Windows tests. Shared development infrastructure supplied connections, with test data isolated by database. Built production targets with tracked Dockerfile and allowlist. The separate Compose project rg-ec2-audit3472 used its own volume and loopback 9448. Never point these tests at a populated installation. Commands below are identifiers for the checks, not a live runbook.

|Check|Status and evidence|
|---|---|
|Source and configuration|PASS. git inventory, targeted sensitive path and pattern checks, npm audit --omit=dev zero runtime advisories. Development and hosted docker compose config --quiet passed. No claim about all Git history.|
|Linux build|PASS with cached layers. docker build --target api and --target web on amd64. npm ci and prune defined, no forced cold download. No Linux path failure in exercised services.|
|Private delivery package|PASS. scripts/aws-package.js against isolated snapshot and tracked manifest generated 113 allowlisted files, 4,478,766-byte tarball with checksum. Includes required graph. Nothing uploaded.|
|Clean deployment|PASS. db, redis and routing started. Maintenance migration executed twice, then api, web, proxy up with --wait. DNS and network paths exercised by SQL, Redis, OSRM, web and TLS. One initial user. ST_DWithin returned true for nearby synthetic points.|
|Production smoke|PASS. tests/deployment.js run from memory using isolated project and port substitutions, timing instrumentation and added 100-call exercise. Restricted role grants, bad origin 403, bad login 401, wrong dashboard 403, closed signup, WSS forecast event, six roles, guest retry and receipt, logout 401, pinned Edge mobile login, registry and log checks passed. Separate forced polling connected.|
|npm run check first attempt|FAIL. 32 pass and 2 fail entries. Updated plan confirmation returned 409 instead of 200 at tests/dispatch.test.js:1697. Parent suite also marked failed. One failing assertion, no build in this run.|
|npm run check repeat|PASS. Lint, 34/34 tests, zero skipped with TEST_FORECAST and TEST_ROADS, 76.98 s test duration, then Next production build. Standalone dispatch confirmation run later passed 24/24 with no skips in 54.33 s. First failure unresolved.|
|Production web output|PASS. Static root, missing page and manifest plus dynamic /[role]. Nested audit snapshot produced multiple-lockfile root warning. Windows compile succeeded, Linux Next start served via Nginx.|
|npm run test:https first attempt|FAIL. TLS, disconnect, account, reliability, PWA, training and replay checks passed before null marker boundingBox at tests/browser.js:307. Bilingual stage did not execute on this attempt.|
|npm run test:https second attempt|PASS exit 0. All five suites including bilingual and browser page-error assertions completed. Stale marker around 32.6 s in one-minute disconnect, recovery and sign-out passed. Separate sessions handled report, GPS movement, verification, two crews, assignment acknowledgement, decline/reassign, scoped status, referral, receipt and closure. Confirmed public cache, offline draft handling and waiting worker update. No proof of zero console warnings across every route.|
|node tests/load.js --smoke|PASS. 50 drivers, 3 rounds, 12 reads, 150/150 observed through Socket.IO-triggered reads, 0 errors, p95 773.74 ms, max 777.64 ms.|
|node tests/secure.js --render --smoke|PASS. TLS Edge, 150/150 rendered marker observations, p95 903 ms, max 912 ms. The signal starts at server receipt, distinct from client round-trip.|
|Backup|PASS. scripts/backup.js --production under isolated project. Restore counts 11/6/2/2/1. Separate DB, same server. No external restore proof.|
|Restarts|PASS. Six users, two incidents, six exercises and eleven migration records unchanged before and after database container recreation and app/proxy restart. HTTPS readiness true. Controlled dependency outcomes in 15.|
|Research runtime|PASS for supported examples. Synthetic forecast, exercise and CPU timings in 07. No separate loaded FastAPI inference endpoint.|
|AWS-specific|NOT TESTED. No live IAM, network, boot, billing, certificates, domain, SSM, CI/CD, CloudPulse, S3 or remote restore. Existing Lightsail unit tests do not validate EC2.|

The Linux smoke uses actual hosted mode. Full multi-browser tests use the local secure combined server on 3443 with the compiled frontend and isolated seeded DB. The latter does not prove every page through the public proxy. TLS used per-process certificate trust and browser pinning only. No global security override. Tests used documented scripts without editing tracked source. All six isolated Compose services stopped after verification. Local artifacts, tags and volumes retained under the no-removal rule. No Docker prune or deletion of user data.

## Role matrix

PASS means exercised locally. PARTIAL identifies limits. NOT IMPLEMENTED describes an absent capability in this revision, not a deployment failure. BLOCKED means the current contract cannot express the scenario.

|Role|PASS|PARTIAL, NOT IMPLEMENTED or NOT TESTED|
|---|---|---|
|Citizen|Registration when enabled, login, guest and signed report, GPS permission and denial, manual pin, tracking and status, clarification, retry, password change|PARTIAL incident history and ETA via scoped timeline and API, no independent exhaustive map or profile-field check. In-app refresh, no OS push.|
|Driver|Login, duty, availability, position sharing, stale warning and recovery, inbox, acknowledgement, decline, mission stages, completion and end duty|PARTIAL route display and manual fallback. Native turn-by-turn and background tracking NOT IMPLEMENTED.|
|Paramedic|Login, assigned case, scoped access, destination review, referral, handover and no transport|PARTIAL history via timelines, dedicated full career history NOT TESTED.|
|Dispatcher|Login, incoming queue, map, verification, availability, tracking, joint review, allocation and override, release and reassignment, referral coordination, closure|PARTIAL reproducibility for updated plan and first map measurement. See R06–R07.|
|Hospital|Login, resource and bed state, freshness, referral approval/decline, concurrent reservation protection, handover confirmation|Hospital-specific analytics NOT IMPLEMENTED. General analytics restricted to dispatcher and admin.|
|Admin|Login, suspension and access, organization, fleet and hospital provisioning, settings, reports, export, synthetic training, exercises and studies|Larger arbitrary hospital/fleet simulation BLOCKED. External monitoring administration NOT TESTED.|

## Module classification

|Module|Result|Scope|
|---|---|---|
|Citizen emergency reporting|PASS|Fictional reports and guest receipt|
|Control room|PASS on repeat|Map and queue, see R07|
|Intelligent allocation|PARTIAL|OSRM comparisons and override passed, one unexplained joint refusal|
|Hospital coordination|PASS|Capacity, referral and receipt|
|Driver and paramedic operations|PASS|Foreground missions only|
|Dynamic routing|PARTIAL|Local graph and unavailable-route handling, no live traffic or full city validation|
|Hotspot prediction|PASS|Synthetic only, no operational validation|
|Predictive repositioning|PASS|Reviewed recommendations, not autonomous control|
|Duplicate detection|PASS|Reference rule checks, limited labelled accuracy in 02|
|Mass casualties and disasters|PARTIAL|Multiple casualties, replay and disruption, no large disaster simulator|
|Analytics and reporting|PASS|Authorized filters, snapshots, replay, PDF and Excel|

Skipped deliberately were physical phone installation and locked-screen tests, sustained 180-round and destructive stress tests, OS reboot or Docker daemon interruption, live public tile validation, real certificate renewal, failed production migration and destructive restore. No AWS or ARM host available under the audit rules. No large graph or trained artifact downloads. Detailed unresolved conditions are in 11 and 12.
