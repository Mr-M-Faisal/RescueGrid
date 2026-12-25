# Verification

## Release rehearsal

Run `node --test tests/deployment/ec2.test.js` for local template invariants, graph rejection, immutable digest checks, compatible and incompatible rollback behavior, simulated CloudPulse registration and release gating. The test suite uses synthetic graph files under ignored .local. Run `npm run check` with TEST_ROADS and TEST_FORECAST set to 1 in a separate test workspace with the prepared graph, virtual environment and disposable development dependencies. Keep all application delivery deadlines intact. The extended dispatch suite allows five minutes for cold training, restarts and SQL tests.

For the production-style Windows rehearsal use a fresh **private** checkout at .local/m19-rehearsal under the workspace. Provide dependencies and only city.osrm* in its own .local/routing. Never share settings or use a production database. Use the following in that copy only, on a machine where 9419 is free. Do not repeat initialization on existing credentials. Choose unique local tags on subsequent releases.

```powershell
$env:COMPOSE_PROJECT_NAME='rg-m19-rehearsal'
$env:RG_TAG='m19a'
node tests/deployment/loopback-cert.js
node deployment/scripts/deploy.js init
node deployment/scripts/presentation.js
$settings='.local/production/settings.env'
(Get-Content -Raw $settings).Replace('8443','9419') | Set-Content -Encoding ascii $settings
node deployment/scripts/graph.js | Set-Content -Encoding ascii .local/production/graph.sha256
node deployment/aws/ec2-preflight.mjs --rehearse
docker build -f deployment/docker/Dockerfile --target api --build-arg RG_TAG=m19a -t rescuegrid-api:m19a .
docker build -f deployment/docker/Dockerfile --target web --build-arg RG_TAG=m19a -t rescuegrid-web:m19a .
node deployment/scripts/deploy.js promote m19a --ec2
node tests/deployment/presentation.js
```

Stop on any failure. Wait at least a full minute between authentication suites to respect the hosted per-IP limit. Run `node tests/deployment/deployment.js --ec2-rehearsal` to verify the mission and browser. Run `node deployment/scripts/backup-offsite.js rehearse` for a local copy and restore, without using AWS. Check `node deployment/scripts/monitor.js` reports Healthy 1 and BackupFresh 0 with exit 1 until a verified S3 upload exists. Build a second compatible tag, promote it and run `node deployment/scripts/deploy.js rollback m19a --ec2`. Inspect the original counts and re-run health. No volumes need removal.

Use a different Compose project for browser development dependencies. Run `npm run test:https`, `node tests/performance/load.js --smoke` and `node tests/e2e/secure.js --render --smoke`. These harnesses create isolated databases. Keep tests on loopback and use synthetic GPS. Never export logs, private keys, session files or record dumps to GitHub.

## AWS staging checks

Validate the [Lightsail template](../deployment/aws/lightsail.json) with cfn-lint and run `node --test tests/deployment/aws.test.js`. These tests use simulated AWS CLI results. Complete the [CloudShell check](./deployment/aws.md#2-review-a-stack-before-creating-it) separately.

For an isolated local rehearsal only, extract the reviewed private archive under `.local/aws-review`. From that directory initialize `node deployment/scripts/deploy.js init demo.localhost` with a matching disposable test certificate and key in its own `.local/tls`. Use a separate Compose project named `rg-aws-review`, the production Compose file and its private settings file. Override RG_BIND to 127.0.0.1, RG_PORT to 9443, RG_SUFFIX to :9443 and RG_TAG to the reviewed local application tag. Check the resolved binding before starting any services. Start the infrastructure, run the one-shot migration job and start the API, web and proxy. From the repository root run `node tests/deployment/deployment.js --aws-loopback`. It pins the hostname and certificate to loopback, creates synthetic records and verifies the six-role flow. Stop only the rehearsal project afterward. Never use live credentials in this test.

## Container checks

Run the existing release checks separately from resource-intensive image builds. Follow [release and verify](./deployment/release.md#release-and-verify) on an isolated, unshared loopback stack. Run `node tests/deployment/deployment.js` before rotating its private bootstrap password. Check access denials, SQL grants, forecast delivery over WSS, distinct crew credentials, all six roles through handover and closure, guest retry and tracking, logout, log redaction and pinned mobile HTTPS. The test persists synthetic records. Verify a second tagged release, the backup count comparison and rollback to a compatible tag. Check that only the proxy publishes a port and the other stack has its own volume. Never run this scenario on a shared domain.

## Release checks

Use the [local installation](../README.md#run-locally-on-windows), the forecast environment, working loopback certificate and healthy PostGIS, Redis and OSRM services. Stop development servers first. The browser and render suites create isolated databases and require exclusive access to port 3443. From the repository root use PowerShell 7. Stop on a failed command and inspect the result before continuing.

```powershell
$env:TEST_ROADS = '1'
$env:TEST_FORECAST = '1'
$env:NEXT_TELEMETRY_DISABLED = '1'
npm.cmd run check &&
  npm.cmd run test:https &&
  .local/venv/Scripts/python.exe -B ai-engine/test_demand.py &&
  npm.cmd run research:models &&
  npm.cmd run evaluate &&
  npm.cmd run test:research &&
  npm.cmd run test:render
```

For a short marker check replace the last line with `npm.cmd run test:render -- --smoke`. Keep the full 15-minute result separate from smoke results. The [device checklist](#physical-device-checklist) remains necessary for field-device claims.

## Verification

Run `npm.cmd run check` with TEST_ROADS and TEST_FORECAST set to 1, then `npm.cmd run test:https`. Both require the local stack. The browser suite uses a disposable database with a trusted local certificate. It tests a delayed GPS reply, landmark changes, candidate cancellation, confirmed coordinates, a 5.9-second comparison with intervening refreshes, manual dispatch during a simulated impact failure, the retry control, a missed-event cursor, the scripted exercise, Urdu layout and waiting-worker reload. The integration suite checks contact deduplication, case-event isolation, hospital confirmation, revision conflicts and deterministic branches.

### Handover and acknowledgement regression

In the isolated HTTPS exercise, request confirmation before publishing the first hospital inventory. Verify the paramedic sees **Request sent**, the receiving hospital sees one alert and publication clears it. Submit an edited fictional reference from the crew dashboard. Verify the same reference is visible next to hospital receipt controls even with the timeline closed. During the manual fallback, ask the dispatcher to contact the crew and confirm there is still one logical mission. The browser action wrapper distinguishes a successful empty HTTP response from a rejected request.

### Dashboard marker timing

With the production build available and port 3443 free, run `npm.cmd run test:render`. Do not run the HTTPS suite on the same port at the same time. For a three-round rehearsal use `npm.cmd run test:render -- --smoke`. The full test streams 50 fictional units every five seconds for 180 rounds. A temporary database and generated credentials isolate the test.

The API captures epoch milliseconds at Express entry. The harness matches vehicle ID and accepted sample time on the dispatcher map after the marker reaches its target. An animation-frame callback checks that the marker has bounds inside the viewport. Both clocks use the same laptop. The test requires 9,000 observations and P95 at or below two seconds. This includes dashboard fetches and animation but excludes uplink time, display hardware and actual phone network behavior. The original `npm.cmd run load` measures a different interval.

On 23 December 2026 the full run on the Milestone 16 development build delivered 9,000 of 9,000 visible marker samples in 180 rounds. P95 was 731 ms and maximum was 2,008 ms. Equipment was Windows 10 build 19045, Core i7-6600U, 8 GiB RAM, Node 24.21.0 and headless Edge at 1440 × 960. Other development checks ran during portions of the measurement. Render detection is a browser proxy for presentation. It does not measure physical pixels or accessibility on a phone.

## Research checks

Run `npm.cmd run test:research` with Edge installed. This regenerates the study twice and compares the six deterministic artifacts byte for byte. Offline Edge checks all nine slides in every condition at 1440 and 360 pixels, arrow navigation, print layout switching, overflow, script errors and external requests. Timings vary by run.

With the local stack healthy, run `npm.cmd run check` with TEST_ROADS and TEST_FORECAST set to 1. The suite checks the ordered trace, paired differences, shifted calls, labelled scores and the actual PostGIS view for all 1,000 pairs. Run `npm.cmd run test:https` for the six-role production workflow. Keep physical device validation separate.

## Dispatch checks

Run the [isolated workflow](#https-workflow) with both feature flags. Deterministic tests use ten-zone fixtures to exercise exact six-minute coverage, loss of the last backup, twelve-minute gaps, service-area boundaries, missing forecasts, a missing route, tied units and a candidate beyond the extra-travel cap. The PostGIS workflow moves a unit after preview and rejects stale single and joint confirmations, checks decision visibility and exercises five-unit joint planning with more than twelve pending slots.

In the HTTPS rehearsal, the dispatcher opens the impact map, chooses an alternate vehicle and zone, checks ten keyboard controls and switches between before and after. The test then confirms a reasoned override and opens the active mission's rationale. Before a second assignment or reassignment, it waits for the dispatcher choice to show the timestamp of the driver's committed position sample. To rehearse a routing outage, use a separate local test environment without OSRM. Confirm that no road ETA is shown, coverage is unavailable and a reason is required. No real dispatch or live traffic is involved.

## Access checks

Use the [isolated workflow](#https-workflow) below. No additional services or account secrets are needed. The API tests exercise attempted privilege injection, duplicate aliases, a disabled signup policy, stale settings and account changes, authentication after credential rotation, socket disconnection, rejected old tokens after restoration, protected administrators, last hospital staff protection, a second hospital account, cross-facility capacity isolation, active shift protection and geographic dispatch exclusion.

The account browser exercise opens a desktop administrator and a 390 × 844 touch viewport. It creates a citizen, changes the password, suspends and restores access, checks local session clearance, creates a provider and hospital staff member, verifies facility isolation and changes the account policy. All changes are confined to the test database. The disconnect exercise runs first on the fresh database, waiting for shift start before injecting the GPS point. The tests following the account exercise use the new session policy. The full suite still exercises all six roles and offline recovery. See the [manual walkthrough](./demo.md#accounts-and-access-rehearsal).

## Review workflow

Use the same commands below. The isolated API tests check citizen ownership, guest key scope, duplicate replies, original coordinates, stale corrections, review-only verification denial and closure for all three categories. The referral exercise checks a pause before request and another before acceptance, stale counts, hold expiry, release and duplicate reviewer acknowledgement.

The HTTPS test uses a private guest tab to complete the Fire rehearsal. Edge also checks the dispatcher facility markers and toggle, referral review, paused and restored service, recommendation age and subsequent handover. The one-minute driver disconnect and the six-role Urdu exercise run against the same temporary database. See the [rehearsal guide](./demo.md#dispatch-and-hospital-rehearsal).

## HTTPS workflow

Use Windows PowerShell, Docker Desktop, Edge and Git for Windows. Follow the [setup instructions](../README.md) including `npm.cmd run setup`, `npm.cmd run routing:setup` and `npm.cmd run forecast:setup` on a fresh checkout. Stop other RescueGrid servers before building. Keep port 3443 free.

```powershell
docker compose --env-file .env -f deployment/docker/docker-compose.yml --profile roads up -d --wait
$env:TEST_ROADS = "1"
$env:TEST_FORECAST = "1"
npm.cmd run check
# First run only, with an empty .local/tls directory
node tests/deployment/loopback-cert.js
npm.cmd run test:https
```

Reuse the loopback identity for up to 14 days. Before regenerating, back up the entire ignored TLS directory privately, including loopback.cnf. Restore any separate device identity before a LAN rehearsal. Never commit the key or install the test certificate into system trust.

The suite seeds a disposable database and starts the production web build, API and sockets on one loopback origin. It verifies the certificate and IP, pins the public key in Edge and supplies the certificate to the test clients for intercepted requests. It cleans up its server and database at teardown. Previews remain under .local. The suite exercises delayed guest responses, ambiguous retries, linked reports, multiple crews, reassignment, hospital handover, English and Urdu dashboards and a 60-second driver disconnect with an online dispatcher. A fresh position must restore availability before ending duty.

## Physical device checklist

Browser emulation leaves these checks open. Use fictional records and the [private HTTPS setup](./deployment.md). Record device, OS, browser, timing and failures without retaining private links or screenshots.

1. Open the same trusted HTTPS address on a phone and laptop without certificate warnings. Install, launch, switch languages and apply a waiting update after saving work.
2. Sign in as driver on the phone and dispatcher on the laptop. Deny GPS, try manual location, then grant GPS and check accuracy and movement. Pause sharing and verify the desk flags a position older than 30 seconds.
3. Lock the phone and observe whether the OS suspends updates. Separately disconnect for one minute. Check stale status and the inbox alert, then reconnect and verify a fresh sample restores availability. Confirm delayed older samples cannot replace it.
4. Interrupt a guest submission after receipt, retry and verify one case and one private tracking link. Exercise refusal, dispatcher release and replacement before arrival. Check the linked ETA and close the exercise.
5. End duty, sign out and check Back, reload and another role for unauthorized access. Check that the RescueGrid public cache contains only the offline page and two icons.

## Local regression suite

With Compose healthy run npm.cmd run check. The integration suite uses a random database name, migrates and seeds twice, starts a private API on an ephemeral port and removes only that temporary test database at teardown. It needs the local PostgreSQL owner's database creation rights. Redis contains expiring sessions. The tests cover six role boundaries, invalid credentials, report validation, a repeated request, competing reservations, live refresh, persistence after API restart, release and token invalidation. The suite also checks guest key isolation, coordinate validation, verification gates and busy shift rejection.

With the app running and RG-01 free, run node tests/e2e/browser.js. This uses local Edge headlessly. It saves home, dark, mobile and citizen views under .local/previews, tests offline fallback and exercises injected GPS, guest pin selection, verification, movement, acknowledgement and end of shift, and leaves two closed fictional incidents in the local demonstration history. No production targets.

For later milestones verify two physical devices on HTTPS, install and update, failed submission retry, GPS denial, interruption and stale samples. Test 50 simulated vehicles every five seconds for 15 minutes with p95 delivery under two seconds. Exercise optimizer failure, event replay and deterministic runs. Record actual hardware and failure counts.

Run node tests/e2e/browser.js --streets to request tiles for the synthetic Faisalabad viewport. Check the printed OSM result because this optional network check does not fail the local suite. Guest tests deliberately interrupt one response after the API saves it and retry using the original key. Preview files include control.png and guest.png. Never publish private links or local screenshots containing credentials.

## Exercises

Use a dedicated local demonstration database. The Edge test publishes fictional free counts of 4 emergency beds, 2 ICU beds and 1 ventilator, then consumes one emergency bed in a completed handover. It updates simulated shift state and leaves closed reports in history. It signs in to all six roles, injects two synthetic GPS positions, measures the ambulance marker on screen, checks decline and resubmission, receipt, crew readiness, a guest no-transport closure, role denial and the admin audit. Hospital and audit screenshots stay under .local/previews.

The disposable API database additionally exercises out-of-order positions, a position aged 35 seconds, fresh assignment after recovery, stale inventory, optimistic capacity edits, referral expiry and release, premature actions and simultaneous approvals for one remaining slot. Check for one success and one conflict. No physical phones or real patient records are involved.

## Road routing and eligibility

Run npm.cmd run routing:setup once. In PowerShell set $env:TEST_ROADS='1' before npm.cmd run check and node tests/e2e/browser.js. The browser exercise needs a running dev instance, both units free and their default equipment. The road-enabled suite requires positive OSRM times and geometry, registers extra resources in an isolated database and tests ownership, capabilities, override requirements and destination filtering. The Edge run activates the second crew, compares RG-20 at Clock Tower and RG-01 at D Ground, records an override, then tests monitor requirements on a guest case. It saves allocation.png under .local/previews. Expected ranking depends on the local extract. Without TEST_ROADS the suite permits manual dispatch when OSRM is unavailable.

## Duplicate reports and multi-crew incidents

Run the road-enabled commands above with Python 3 available. The API suite checks positive and distant duplicate examples, access denial, reversible linking, witness status, simultaneous assignments, crew isolation and closure in stages. It generates two matched 500-call runs, compares saved frames, branches three disruptions and checks the incident count. A small controlled network verifies policy ordering independently of the installed roads.

In Edge the road-enabled workflow also generates and branches a scenario, merges two citizen reports, undoes and repeats the decision, verifies two casualties, assigns both units and releases RG-20 after no transport while RG-01 completes hospital handover. The guest retry exercise remains independent. This creates saved exercises, witness history and closed missions on the local demo database. Screenshots stay under .local/previews.

## Demand forecasting

Prepare forecasting and routing first. Run these from Windows PowerShell with Compose running. Stop the development supervisor before the production build.

```powershell
npm.cmd run forecast:setup
.\.local\venv\Scripts\python.exe -B ai-engine/test_demand.py
$env:TEST_FORECAST='1'
$env:TEST_ROADS='1'
npm.cmd run check
npm.cmd run dev
```

In another terminal set both flags and run node tests/e2e/browser.js. An admin training run is saved in the demo database. An already signed-in dispatcher must receive the new option, replay the first held-out hour, toggle the past layer, navigate by keyboard and inspect ten error rows. Edge also checks the narrow dark layout. Screenshots stay under .local/previews.

The Python tests perturb future outcomes and check a zero-count tie. The isolated API suite denies unauthorized requests and invalid seeds. TEST_FORECAST enables training, concurrent and repeated retries, saved-run equality, independent test MAE recalculation, deterministic generation, notification and incident count checks. TEST_ROADS controls the separate OSRM regression suite.

## Repositioning

Use the Milestone 6 commands with both flags set and six default sites enabled. API tests cover access, invalid coordinates, site creation and deactivation, no available unit, changed locations, rejection, approval retry, driver ownership, arrival, decline and emergency preemption. The optimizer tests exercise capability scarcity, travel penalties, hard coverage, move limits and infeasible fallback. Check all four policies receive 500 calls per seed and D moves start on 30-minute boundaries.

Edge saves a comparison, opens the zone report, rejects an initial plan, pins Central station, approves it and confirms arrival as RG-01. It checks two joint suggestions before completing the dispatch and hospital workflow. Local previews include coverage.png and policies.png. Runs leave synthetic studies, orders and closed mission history in the local demo database.

## Analytics and exports

Follow the full Milestone 6 test sequence with both flags enabled. Run setup first for the new dependencies and schema. The disposable API suite exercises concurrent generation, mismatched retries, role and owner boundaries, combined filters, an empty period, distinct original cases, referral and fleet counts, stable snapshots, 80 paired rows and both binary formats. A separate PostGIS fixture evaluates nine labelled duplicate candidates.

The six-role Edge exercise generates reports as both authorized roles, changes the status filter, restores an older snapshot, pages through disruption results and checks mobile overflow. PDF and XLSX downloads and dashboard screenshots stay under .local/previews. Reconcile workbook case rows against daily and overview totals. Compare hospital declines and arrivals against their contributing records. Check PDF page titles, repeated headers and unavailable markers. Never commit the local reports.

## Localization and offline behavior

Run the full forecast and road checks above. With the dev server running, run node tests/e2e/bilingual.js after the English Edge exercise. It checks 360 px RTL layout, install guidance, offline deep-link recovery, role sign-ins, language switching and draft preservation during reconnection, report panels and the exact three cached paths. Store local screenshots only in the ignored preview folder. API tests check denied origins, authentication scheme, response headers and invalid JSON alongside the existing role and retry tests.

Run npm.cmd run load with Compose ready. For a 15-second diagnostic use npm.cmd run load -- --smoke. The full test creates a disposable database, registers 50 fictional drivers, starts shifts, connects a dispatcher and sends 180 synchronized bursts five seconds apart. Elapsed time starts before each position request and ends when a socket-triggered dispatcher dashboard read contains its sample timestamp. Missing samples, request errors or nearest-rank p95 at or above two seconds fail the test. This measures local delivery through the API, excluding screen rendering and mobile networks.

On Windows 10 build 19045, Node 24.21, Core i7-6600U with four logical processors and approximately 8 GiB RAM, all 9,000 samples arrived in 460 dashboard reads. There were zero request errors. P95 was 971 ms and the maximum was 2,512 ms. The percentile goal passed. Individual updates can exceed two seconds.

## Frozen evaluation

Run node --test tests/research/evaluation.test.js for a database-independent regression check. It replays the frozen fixture twice, verifies its digest, compares deterministic outputs, checks the report structure and reproduces the published D minus C differences for p90, six-minute coverage and unserved rates. Run npm.cmd run evaluate twice and compare the hashes of all five files in .local/evaluation. Expect 320 run rows, 32 metric rows and 40 zone rows excluding headers. Open comparison.html at 360 and 1366 px, switch among all four scenarios and verify the ten bars, five measures and horizontally scrollable table. The full verification command remains npm.cmd run check.
