# RescueGrid milestone report · 25 December 2026

## Root consolidation · 25 December 2026

The working directory now has 23 entries including four local items. The tracked root has 19. The development Compose file and environment template moved into [deployment/docker](../../deployment/docker). Use the root [npm commands](../development.md) to select the correct file and private environment. Startup and routing live under deployment, with model tooling under ai-engine, experiments under simulation and icon generation under frontend. Dispatch and scenario playback both import simulation algorithms. The [optional Explorer script](../../deployment/scripts/explorer.ps1) was previewed only.

The replacement `.local/venv` passed dependency checks, both Python tests, a local FastAPI health probe and predictions with ten archived models. Five historical test junctions now point there. The former environment and two old pre-merge Next.js caches were removed. The 500-run experiment matched six deterministic research outputs and five evaluation files. Timing and the two timing-dependent briefing formats varied. The offline briefing passed at 360 and 1440 pixels.

The development Compose configuration matched the previous resolved configuration. The isolated test project passed the migration and backup rehearsal, all 41 Node tests, lint, the production frontend build and five HTTPS browser scripts including six roles, tracking, Urdu, draft recovery and manifest checks. These were emulated browser checks. Bash syntax, both workflow files and SSM YAML parsing, three CloudFormation lint checks and the 131-file local deployment package passed.

The full check and both Python tests passed again after removing the old environment. The development supervisor started and stopped successfully. Edge opened the landing page, registration form and driver dashboard. The 50-vehicle smoke test delivered 150 updates with zero errors. Rendering all 150 markers took 2,044 ms at p95 during concurrent builds, exceeding the 2,000 ms limit. The unchanged repeat passed at 1,890 ms. This short run does not establish sustained performance.

Both Docker targets built from the working directory as `root40`. Only the isolated rehearsal copy used `rg-root40` in its two project-name guards. Preflight, both running image IDs, Nginx syntax, HTTPS, WSS, all six sign-ins, dispatch through closure, guest tracking, forecast delivery and mobile admin access passed. Two restores matched 11 migrations, 11 users, two incidents, two reports and one assignment. Database and API restarts passed. Monitoring reported Healthy 1 and exited 1 for BackupFresh 0 without a remote upload. The test stacks were stopped with volumes retained.

Next, allow additional disk space before repeating cold builds and run the sustained marker benchmark on an idle host. Stage matching release assets and images together because the host contract changed. Live AWS, remote Actions, off-site uploads and physical phones remain unverified. No publication or cloud changes were made.

## Earlier root directory cleanup · 25 December 2026

The earlier restructure reached main at `40a7dec`. This follow-up stays local. Production Docker definitions now live in [deployment/docker](../../deployment/docker). The root Compose file still starts development services. The shared Python environment remains at the root. npm uses `.local/npm-cache`. The obsolete apps tree contained only the former Next.js build. Historical reports below retain the paths used at the time.

Offline installation resolved 483 packages. The full check passed lint, 41 Node tests and the production frontend build. Both Python tests and all five HTTPS scripts passed. The six deterministic research outputs and five evaluation files matched the prior run. The comparison covered 29 browser screenshots with no dimension changes. Dynamic content varied.

The normalized production and EC2 Compose configurations matched their predecessors except for the intended Dockerfile location. Bash syntax, workflow and SSM YAML parsing, CloudFormation lint, graph preflight and the 131-file release package passed. Docker's web build check passed. The API build reached image export after its Python and Node checks. Export was stopped because the Windows system drive was nearly full. The fresh web image was deferred. The isolated rehearsal used the previously verified rgref227 images with the updated Compose files, a private loopback certificate and a separate rg-cleanup40 project. Only that test copy pinned the rehearsal guard to its new project name.

The rehearsal passed Nginx syntax, TLS, WSS, six-role sign-in, dispatch through handover, guest tracking and backup restoration. The copy contained 11 migrations, 11 synthetic users, two incidents, two reports and one assignment. The monitor returned Healthy 1 and exited 1 as expected for BackupFresh 0 without an off-site upload. The test containers were stopped with volumes preserved.

### Docker build follow-up

Both [production targets](../deployment/infrastructure.md) built and exported locally with the tag `final40`. An isolated copy of the current source used the earlier line endings where normalized text matched, allowing Docker to reuse dependency layers. The working checkout was unchanged. The test verified both running image IDs, 11 SQL migrations, PWA assets, Nginx syntax, TLS, WSS, access controls, forecasting and a six-role mission through closure. Only the disposable rehearsal copy pinned its preflight and log reader to `rg-final40`.

The local backup restored with matching counts before and after the database restart. Both database and API restart checks passed. The monitor reported Healthy 1 and BackupFresh 0 as expected without an off-site upload. The rehearsal stopped with its volumes preserved. All 21 original volumes and all six originally running container IDs were still present. Docker reclaimed 457.2 MB internally without shrinking its Windows virtual disk.

Next, restore Windows disk headroom before another cold build. The new layout changes the host contract digest. Stage matching assets and images together. Live AWS and remote GitHub Actions remain untested for this change.

## Local structure review · 25 December 2026

The [pre-merge report](../testing/pre-merge-report.md) records the comparison with 227253e. The final run passed 41 Node and two Python tests, the production build, all five HTTPS scripts, research replay, both container builds, private six-role deployment, restore and same-image rollback. The initial Urdu test import failed and was corrected. Marker timing and reconnect checks failed under concurrent load and passed on repeat. From the actual repository root, the supervisor started with the isolated environment and Compose file. Edge passed the landing page, registration form, driver login and live dashboard checks. The nested startup delay remains unexplained.

Next, review the local diff and repeat sustained timing on the target hardware. Physical device testing and live AWS checks remain open. No merge, push or cloud deployment was performed. Earlier entries retain historical command paths.

## Previous milestone

### Milestone 19 · EC2 deployment remediation and production automation

Implementation and local verification only. **No AWS resources were created, no cloud release was triggered, and no live CloudPulse settings were changed.** See the [EC2 runbook](../deployment/ec2.md), [test procedure](../testing.md) and [pre-remediation audit](deployment-audit/README.md).

- Added the single-host Ubuntu EC2 stack template, presenter-only HTTPS, SSM administration, retained encrypted data storage, versioned backup bucket, two immutable ECR repositories, CloudWatch alarms and optional environment-bound OIDC roles. Kept Lightsail separate.
- Added a release contract hash, a 24-file graph fingerprint, EC2 preflight, host setup and prebuilt promotion. A newly extracted 127-file private archive matched both digests. Hosted maps use the local grid. No external tile traffic is needed.
- Fresh EC2 initialization issues independent credentials for six fictional roles. Only the maintenance service mounts presentation credentials. The isolated stack passed all six logins, closed registration, HTTP 429 on overlapping exercises, successful retry and citizen denial. It served the six-role HTTPS mission including guest idempotency, forecasting, authenticated sockets, capacity, referral, handover, closure, logout and mobile admin after Docker restarted.
- Verified two local release tags and rollback using the same tested image pair. The separate offline copy restored to a new database and matched 11 migrations, 11 users, two incidents, two reports and one assignment. No database was restored over live data. The monitor reported healthy HTTPS and correctly flagged absent off-site backup evidence. Local recovery archives and verification clones remain private.
- Added manual opt-in promotion through GitHub Actions, OIDC, ECR and a restricted SSM document. Branch pushes run CI only. The Linux CI baseline excludes local road and Python fixtures. The full local approval suite remains required. Tested CloudPulse with a fake HTTP client, and simulated a failed health check with compatible and incompatible rollback targets.
- The first local check exhausted the two-minute parent test deadline after a cold forecast and API restart. Its teardown caused follow-on request errors. Extended the forecast-enabled suite budget only. With roads and ML enabled the repeat passed lint, 39/39 tests with zero skipped and the production Next build. Next warned about the extra lockfile in the nested test copy. The final EC2-specific suite passed 7/7 including two additional role and rollback tests. YAML parsing, Bash syntax checks and local template invariants passed.
- The initial HTTPS browser run timed out waiting for offline navigation. The check now waits for a controlling, activated service worker and the cached fallback, then verifies that the worker served the navigation. The complete HTTPS rerun passed, including one-minute disconnect and recovery, mobile accounts, forecasts, allocation, GPS, handover, report exports, all six RTL roles, update handling and local cache boundaries.
- 50 simulated drivers sent 150 updates per smoke run. The first delivery p95 was 2,643 ms and missed the 2,000 ms target. Two independent repeats passed at 1,150 and 1,257 ms. All three delivered 150/150 with zero errors. The separate HTTPS render check passed 150/150 at 1,715 ms p95. The cause of the initial latency spike was not established. Run a sustained load test on the intended host before making a performance commitment.
- The API stopped cleanly with its configured memory and process limits. The EC2 Redis wrapper initially required a forced stop. Changed the overlay to pass authentication via stdin and replace the shell with the entrypoint. A new Redis-only rehearsal passed authenticated readiness and exited with code 0. The final 127-file package, graph and release fingerprints were checked again. The release workflow cannot deploy on push.

Remaining verification requires separate approval for a paid host, IAM and SSM execution, real ECR promotion, independently restored S3 backup, public DNS and certificate renewal, live alert delivery and physical phones. The single host is for controlled academic use. Next review the private rollout gates with the owner.

## Previous milestones

### Milestone 18 · AWS deployment configuration

#### 24 December readiness review

Ready for a restricted staging attempt once the account prerequisites are confirmed. Public readiness remains unverified. Added a read-only CloudShell preflight, validated IPv4 octets, checked the static DNS target before certificate issuance, serialized image builds and scanned archive inputs for private material. The preflight tests simulate AWS responses. The workstation has no configured AWS CLI or AWS profile.

The new 113-file archive passed checksum verification and Bash syntax checks. A root extraction missed the expected file-mode assertion. Extracting as the intended Ubuntu UID 1000 with umask 022 gave mode 644 for code and graph data and 600 for credentials. An isolated Docker rehearsal used the packaged configuration, fresh secrets, a synthetic hostname on loopback and the existing m17 application images. Six roles, forecast over WSS, handover, logout, guest retry, log checks and mobile-sized admin sign-in passed. Backup restoration matched 11 migrations, 6 users, 2 incidents, 2 reports and 1 assignment. The review containers were stopped and their data retained.

The Mumbai CloudFormation lint and original private HTTPS health check passed. The first full check lacked the development database on port 5432. After starting the existing development Compose services, `npm.cmd run check` passed lint, all 34 tests with zero skips and the production build with routing and forecasting enabled. Remaining external work includes account validation, an authorized fresh host build, public DNS and certificate tests, external access checks, backup storage and monitoring delivery.

#### Initial configuration

Prepared a [Lightsail deployment](../deployment/aws.md) for one Ubuntu host with a static IPv4, SSH restricted to a presenter /32, HTTPS initially limited to that address and standalone certificate validation on TCP 80. The template retains the host and IP to protect state. Retained resources can continue to incur charges. There is no public installation.

CloudFormation lint passed offline for ap-south-1. The full check with roads and forecasting passed all 33 tests, lint and the optimized build. The 113-file archive passed its SHA-256 check, shell syntax tests and offline Linux extraction. The demo hostname probe verified SNI, Host and certificate checks with synthetic responses. The local deployment passed its separate health check. The first local probe produced a Node warning about IP-based SNI, corrected by limiting the override to DNS names.

The AWS CLI is absent locally. No infrastructure, account, DNS or certificate authority changes were made. Ubuntu installation, actual region availability, server capacity, certificate issuance, renewal and external phone access remain unverified. Next, review pricing and authorization with the owner, choose an existing hostname and Lightsail key pair, then stage privately and repeat the six-role rehearsal before considering public access.

## Previous release

### Milestone 17 · Production deployment and security hardening

Built on d36c7bc. The [operator runbook](../deployment/release.md) covers an isolated single-host release for fictional simulations. No public deployment, paid resources or real emergency connections.

1. Restored the development archive to a fresh database and rehearsed 008 through 011 before migrating the original. Counts stayed at 9 users, 39 incidents, 33 reports and 33 assignments.
2. Added exclusive local credential generation, mounted secrets, canonical origin and certificate preflight. Docker build inputs are allowlisted.
3. Built a non-root Next.js image and a non-root API image containing the Python forecast worker. The private stack uses its own PostGIS volume, ephemeral Redis and the local read-only OSRM graph.
4. Published only Nginx on loopback port 8443. The runbook documents the separate domain configuration.
5. Verified server identity, HTTPS, HSTS, the Socket.IO handshake and authenticated WSS forecast delivery.
6. Separated migration and runtime access, restricted grants, disabled signup initially, removed demo password fallback from hosted accounts and limited login attempts.
7. Exercised tagged release, readiness checks, log rotation configuration, restore verification, rollback and return to the latest tag.

### Milestone 17 evidence and issues

- With roads and forecasting enabled, `npm.cmd run check` passed lint, all 31 tests with zero skips and the optimized build. A concurrent Docker unpack previously pushed the integration suite past its 120-second deadline. The rerun took 72.3 seconds with the original limit. Final lint passed separately.
- The first Linux build excluded locale.jsx. Its addition to the Docker allowlist fixed compilation. The first browser run timed out on plan rejection. The browser test now waits for the position update and verifies the decision HTTP response before checking the displayed confirmation.
- The isolated deployment test verified authorization denials, restricted SQL privileges, all six dashboards, dispatch through handover and closure, guest retries, tracking, logout, log checks and a pinned mobile admin sign-in. Upgrade restored 11 migrations, 6 accounts, 2 incidents, 2 reports and 1 assignment. Both backup checksums matched. Release m17-rc1, upgrade to m17, rollback to m17-rc1 and return to m17 each passed readiness checks. These tags exercise the same application revision. Schema downgrade was intentionally excluded.
- The complete HTTPS suite passed after synchronization, including network recovery, standby decisions, analytics exports, GPS, referral handling, waiting worker, offline recovery, Urdu and all six roles. Repeating the container workflow after rollback exposed a reused synthetic handover reference. The database correctly refused the duplicate. The test now derives the reference from the incident ID. The repeat passed against retained records, including the mobile sign-in. The interrupted fictional case remains in this private test volume.
- The npm production audit found zero known vulnerabilities. This does not assess operating-system images or Python packages. Container port bindings, runtime users, secret mounts and metadata were checked. Local credentials, certificates, archives, restored databases and synthetic records remain private.
- Next task is an operator-approved environment review. Rotate the rehearsal admin credential before sharing, arrange independent security and image review, encrypted external backups, alert delivery, DNS and trusted certificate renewal. Validate installation, background GPS and device locking on physical phones. No public endpoint has been provisioned.

## Previous milestone

### Milestone 16 · Final reliability, proposal compliance and presentation readiness

Built on 3a0850d. All exercises remain fictional. No new dependencies, database migrations or external messaging. The [demonstration guide](../demo.md#two-call-rehearsal) and [test protocol](../testing.md#verification) describe the workflow.

1. Stable road inputs now share a sequential polling cycle. Changed inputs cancel old reads. Basic eligibility and a required manual reason remain available when the coverage comparison fails. The map distinguishes coincident points from usable road estimates.
2. A preset follows the pin independently of the landmark. Late location callbacks cannot displace a newer choice. Pending GPS requires confirmation or cancellation before submission.
3. The two-crew rehearsal compares alternative dispatches. A separate four-unit C/D trial holds the joint rule fixed. Both first waits were 266 seconds. The second waits were 223 and 332 seconds.
4. The seeded exercise integrates simulated road movement, a witness, signal loss, stale tracking, restoration, bed changes, referral and handover. It writes no missions.
5. Authorized snapshots carry missed event IDs and unread alerts. Crew contact and hospital confirmation requests reuse the local outbox. Repeated requests deduplicate. Paramedics can edit fictional handover references.
6. Added a rendered marker benchmark, delayed browser checks, Urdu rehearsal controls and a waiting-worker test.
7. Archived fitted models locally, committed only synthetic provenance and expanded the briefing to nine slides with a printable fallback and a research comparison.

### Evidence and issue log

- The first development build caught an unclosed GPS preview expression. Corrected it before starting browser measurements. Two focused integration runs passed all 24 results with the forecast and road flags enabled. The second included authorized missed-event recovery.
- Browser verification caught two ambiguous assertions. The rehearsal check now targets the timestamped stale event. The handover check reads the visible hospital action panel instead of the collapsed timeline. A later check exposed an acknowledgement defect. The web API helper now returns null for confirmed HTTP 204 responses, keeping them distinct from failed or paused actions. The crew contact and stale-capacity workflows exercise that behavior.
- The original evaluation produced 320 runs. Two Python tests passed. Seed 42 reproduced all 1,690 forecast values and the checked-in model manifest. The 500-run extension reproduced all six deterministic artifacts byte for byte. Offline Edge verified nine slides across five conditions at 1440 and 360 pixels. The nine rendered PDF pages were visually inspected.
- The full loopback HTTPS marker test on the development build observed all 9,000 samples across 50 units and 180 rounds. P95 was 731 ms. The 2,008 ms maximum exceeded two seconds for an individual update. The percentile criterion passed. A separate three-round smoke check on the final build delivered 150 of 150 samples with P95 597 ms and maximum 603 ms.
- Final verification after the response fix passed lint, 31 of 31 Node tests with zero skips, the production build and the full continuous HTTPS suite on one disposable database. The dispatcher observed staleness after 32.074 seconds of the one-minute disconnect. Mobile registration, delayed planning, fallback, retry, contact, confirmation, handover, reassignment, exports, the Urdu rehearsal and all six dashboards passed. The waiting service worker preserved the draft until explicit reload. The public cache contained only the offline page and two icons.
- All 320 original policy runs matched the shared metrics in the extended study. The release record links Milestones 1 through 16 to their tests. The staged snapshot scan inspected 127 files for sensitive paths, credential patterns and exact local secret or key matches. No matches were found.
- The production dependency audit found zero known vulnerabilities. Local training outputs, certificates, private settings, logs, previews and reports remain excluded.
- Physical installation, background screen locking and phone radio recovery remain open. Next rehearse on a trusted phone and laptop, then evaluate larger fleets and zone-level safeguards. The fictional results cannot establish field effectiveness.

## Milestone 15 · Advanced research evaluation and presentation readiness

Built on 09d9a55. Delivered seven items covering simultaneous arrivals, shifted geography, replay of the coverage-aware recommendation, labelled duplicates, ordered trace verification, batch timing and a seven-slide offline briefing with a six-role guide. The [final report](../research/final-report.md) answers the four research questions. No new dependencies, migrations or live assignment changes.

### Evidence and issue log

- The initial check hit a refused PostgreSQL connection. Started Docker Desktop and verified healthy PostGIS, Redis and routing containers. With TEST_ROADS and TEST_FORECAST enabled, `npm.cmd run check` passed lint, all 31 tests with zero skips and the production build. PostGIS agreed on all 1,000 generated candidate decisions.
- `npm.cmd run test:https` passed on loopback with Edge and a disposable database. The suite covered a one-minute disconnect, accounts, guest retries, forecasting, ten-zone review and override, two crews, reassignment, referrals, handover, no transport, exports, all six Urdu roles and public cache isolation.
- `npm.cmd run evaluate` produced the original 320 runs. All eight shared outcome measures matched their counterparts in the 500-run extension. Baseline D minus C timely coverage improved by 3.58 points and by 2.50 under Shift. Baseline P90 improvement remains unproven. Matching precision was 66.17% with 62.20% recall.
- A shell file filter yielded an empty comparison set. The permanent replay test now names all six deterministic files. Fixed the browser Event reference flagged by lint. Final lint, both focused experiment tests and `npm.cmd run test:research` passed. Two runs matched byte for byte, including the combined ordered trace starting ddef0bd9ca67. Offline Edge passed all conditions at 1440 and 360 pixels including navigation and print switching. In one local run E selection P95 was 0.0437 ms across 8,827 baseline batches. Timings exclude I/O and vary by run.
- The production dependency audit reported zero known vulnerabilities. Generated reports, browser captures, TLS material and local settings stay outside Git.
- Next test more fleet sizes and zone safeguards. Physical installation, locking and radio recovery remain unverified. Use the offline briefing as a presentation fallback. The fictional study does not validate clinical performance.

## Milestone 14 · Advanced dispatch intelligence and coverage impact

Built on f7d85ac. The seven additions are per-candidate road coverage, forecast calls at risk, a ten-zone comparison map, a bounded coverage-aware alternative, incident-aware joint matching, stale confirmation checks and timed assignment records. The dispatcher keeps control. No schema changes or new dependencies were needed.

### Results and verification

- With TEST_ROADS and TEST_FORECAST enabled, `npm.cmd run check` passed lint, all 28 Node test results with zero skips and the production build. Deterministic fixtures cover tied responders, provider boundaries, missing forecasts, crossing the six- and twelve-minute thresholds and excluding excess detours. The integration run rejected outdated single and joint confirmations and exercised a five-unit joint plan with deferred slots.
- A separate local check simulated an OSRM failure and a 51-unit fleet. Both returned unavailable coverage explicitly. The latter skipped the matrix entirely. The production dependency audit reported zero known vulnerabilities.
- Edge over loopback HTTPS compared ten zones, switched candidates and map states, displayed the forecast alternative and inspected the rationale after an override. Lint passed again after strengthening the browser assertion.
- The first HTTPS run timed out on the second casualty after the driver refreshed their position. The old choice could remain visible while the comparison was loading. Fleet changes now clear superseded options. The test checks the committed position timestamp on the dispatcher screen before confirming. Busy-unit motion no longer invalidates an unrelated individual comparison.
- A subsequent run stalled in forecast selection because the test read a placeholder before the saved list refreshed. The forecast and analytics tests now wait for a selected, enabled option. Lint passed again after that test-only change.
- The next Edge run passed multi-crew dispatch, handover, exports, six-role Urdu and cache checks, then timed out awaiting the initial GPS position in the disconnect exercise. The test now waits for a committed shift before injecting a position and checks the API response. This preserves rejection of old samples. The disconnect exercise runs first on a fresh database.
- After the changes, the full check again passed all 28 results and the production build. Lint and the final continuous HTTPS suite passed on one temporary database, including the GPS response, one-minute offline interval, registration, guest retries, forecasts, zone comparison, two crews, hospital handover, PDF and Excel, all six Urdu roles and cache isolation. The Git snapshot scan covered 115 files and found no local secrets, key material or private artifacts.
- The simulation adds 60 seconds per expected call losing six-minute coverage and allows at most 90 extra travel seconds for its secondary suggestion. Results describe a generic next call at a representative point. They do not validate response outcomes. Individual impact is bounded at 50 available units, joint dispatch at eight units and twelve verified slots, and standby placement at four units. The frozen study is unchanged.
- Next evaluate the live rule using matched overlapping calls and a shifted geographic demand profile. Physical-device checks remain open.

## Milestone 13 · User registration, accounts and organization access

Built on 83058e5. Citizen-only signup, staff provisioning, account suspension and password changes, organization boundaries, geographic permissions, searchable administration and account settings are available through the existing six dashboards. Hospital colleagues share their facility's capacity and decisions. Crew records still require individual vehicle links. System administrators and dispatchers oversee the simulation network.

### Results and verification

- With TEST_ROADS and TEST_FORECAST enabled, `npm.cmd run check` passed lint, all 25 Node test results with no skips and the production build. Account tests include unauthorized role fields, suspended and restored sessions, socket removal, hospital isolation, the final enabled hospital account, settings conflicts and geographic assignment denial.
- A separate disposable upgrade from 010 to 011 retained all six fictional password hashes, crew and hospital links, an existing incident and free capacity. The production dependency audit returned zero known vulnerabilities.
- The first HTTPS run timed out on an exact text match for the service-area selector. After targeting its accessible combobox name, lint and the Edge account workflow passed. A 390 × 844 touch profile registered, changed its password and lost access on suspension. The administrator restored access, searched the directory, provisioned a provider and hospital colleague, and changed registration and session policy.
- The next run exposed a timing issue in the saved policy comparison test. The result rendered while the saved list still had a disabled placeholder. The test now waits for the selected study option before sharing its ID with the dispatcher. Edge then passed the comparison, standby, multi-crew, referral, handover, exports and six-role Urdu checks.
- The final `npm.cmd run test:https` completed successfully, including cache isolation, offline recovery, the 60-second emulated driver disconnect, stale alert, recovered availability and sign-out. The Git index check covered 112 files, including matching against local secret values and TLS key material. Local environment, logs, previews and certificates remained ignored.
- The West/East split at 73.1° E is a simulation assumption. It applies to shift starts, proposed standby sites and new scene assignments. It leaves ongoing journeys and GPS reporting intact. Seed and registry accounts start with a shared local demo password. This installation is for trusted exercises. Physical device acceptance and external identity verification remain outside the automated evidence.
- Next rehearse the [account demonstration](../demo.md#accounts-and-access-rehearsal) on trusted devices. The next software priority from the review is showing zone-level coverage changes before a dispatcher chooses a single ambulance.

## Milestone 12 · Dispatcher review and hospital coordination

Built on ba1d79a. The presentation review and finalized proposal informed seven additions. Fire, flood and industrial reports have a review-only closure. Dispatchers can request a landmark, apply an audited correction and toggle hospital and standby markers. Hospital managers publish enabled services. Paramedics see capacity age. Dispatchers review declined and expired referrals independently from inbox alerts.

### Results and verification

- With TEST_ROADS and TEST_FORECAST enabled, `npm.cmd run check` passed ESLint, all 23 Node test results with zero skips and the production build. The disposable database exercised migration 010 and repeat seeding. Tests covered guest-key isolation, unauthorized replies, a stale correction, a paused service before request and acceptance, hold expiry and duplicate acknowledgements.
- Local HTTPS Edge completed the guest Fire exercise, map toggle, service pause and restoration, capacity age, referral review, ordinary handover, no transport and report downloads. The production dependency audit found zero known vulnerabilities.
- The full `npm.cmd run test:https` run passed, including Urdu navigation across six roles, offline recovery, cache isolation and a one-minute emulated driver disconnect with stale alert, fresh recovery and sign-out. The Git index scan covered 108 files and found no matching local secrets or private artifacts.
- The reporter can answer one structured question per report. Correction uses one of the four simulated landmarks before verification. Service availability covers emergency beds, ICU and ventilators. Pausing a service preserves existing reservations. The review queue includes outstanding decisions even if crew actions have progressed.
- Physical-device acceptance remains open. Next rehearse the [review workflow](../demo.md#dispatch-and-hospital-rehearsal) on trusted devices. The recommended next software milestone is citizen signup and staff administration with organization and geographic permissions.

## Milestone 11 · Critical fixes and reliability

The production PWA, API and sockets now share a [private HTTPS origin](../deployment.md#shared-https-demonstration). Guest tracking waits for each response and preserves retry identity after an uncertain submission. Linked reports use the active response estimate across crews. Drivers can decline before acknowledgement or report a pre-scene breakdown. Dispatchers retain control of release and reassignment. Migration 009 retains the assignment history and adds persistent local alerts. Driver actions require the current assignment ID.

### Results and verification

- Docker Desktop was stopped at resumption. Starting it restored PostGIS, Redis and the local router. The initial HTTPS workflow exposed duplicate override controls after switching casualty missions. Distinct React keys fixed the issue and the test checks for exactly one control. A later intercepted POST failed certificate verification in the Node client. The browser test processes now trust the loopback certificate locally without changing system trust.
- Edge exercised a lost response followed by throttling, 3.5-second tracking responses, tracking link changes, crew release and reassignment, hospital handover, no transport, role denial, forecasting and report exports over HTTPS.
- With routing and forecasting enabled, `npm.cmd run check` passed lint, tests and the production build. After the test certificate change, lint and all 22 tests passed again with zero skips. `npm.cmd run test:https` passed including Urdu navigation across all six roles, offline recovery and public cache checks. During a 60-second emulated phone disconnect the desk received a stale-position alert. A fresh position restored availability and both sessions signed out after duty ended.
- The production dependency audit reported zero known vulnerabilities. The Git index scan covered 105 files, including checks against local secret values and key material. Environment files, TLS material, previews and the virtual environment stayed ignored.
- Physical installation, OS permissions, screen locking and cross-device LAN behavior remain unverified. Next follow the [phone and laptop checklist](../testing.md#physical-device-checklist) on trusted hardware before the live presentation.

## Milestone 10

### Pre-presentation review of 80f77d9

The finalized PWA proposal still requires a shared HTTPS release and physical phone/laptop acceptance. A local Edge check with intercepted guest requests reproduced two issues. A lost response followed by HTTP 429 caused the next submission to use a new request identifier. With 3.5-second replies, tracking remained on the loading message after four responses. Local OSRM returned no usable estimate for Clock Tower to itself and 687 seconds from Clock Tower to Canal Road. Rehearse the proposed Canal Road collision with distinct vehicle and scene locations.

The first full check failed during the disposable API restart and subsequent calls were refused. An isolated rerun with both feature flags passed lint, all 21 tests and the production build. The intermittent cause is unconfirmed. Next preserve retry identity, serialize guest polling, check linked-report ETA and rehearse the two-device workflow before claiming acceptance. No application fixes were made in this review.

Milestone 10 builds on 4763e14. It includes the evaluation command, frozen synthetic fixture, [final report](../research/final-report.md), [demo guide](../demo.md) and regression test. Generated outputs and environment files stay local.

### Results and verification

- Running npm.cmd run evaluate twice produced identical hashes for all five generated files. The offline comparison, summary and three CSV files are in .local/evaluation. The replay covers 320 policy runs and reproduced all 12 published comparisons. Baseline six-minute coverage rose 3.58 percentage points overall, while Clock Tower lost 18.91 points. Under closure the unserved share increased by 0.47 points.
- With both feature flags enabled, npm.cmd run check passed lint, all 21 test results with no skips and a production build. Edge switched among all four scenarios at 360 and 1366 px. Each view rendered ten zones and five measures without page overflow. The local development server was restored.
- The frozen replay does not rerun road extraction or model training. The guided demonstration has not been presented to a live audience. Next validate the bilingual PWA on physical devices and repeat the study with other demand profiles, fleet sizes and zone-level safeguards.

## Milestone 9

Milestone 9 builds on fd164dc. The six dashboards, guest flow and sign-in share an English and Urdu interface with RTL navigation, language and theme preferences, focus indicators and mobile controls. Installation guidance and a public bilingual offline page complement network recovery, coalesced position notifications, the fleet load harness and stricter HTTP boundaries.

### Verification and limitations

- Lint found browser-global references and a dictionary syntax mistake. An Urdu screenshot exposed misencoded punctuation. The first offline test also timed out after reconnecting. Corrected the translation keys and added a connectivity check before reloading the original route.
- Two development-server browser runs stopped at GPS sharing and the coverage panel. With the production build held fixed, Edge passed the complete English workflow including two GPS updates, standby planning, replay, duplicate review, two crews, referrals, handover, no transport, role denial and PDF and Excel exports. The separate Urdu run passed all six dashboards at 360 px, install help, offline navigation, draft retention after switching language and reconnecting, and the three-file cache allowlist.
- With TEST_FORECAST and TEST_ROADS enabled, npm.cmd run check passed lint, 20 test results without skips and a production build. The production dependency audit reported zero vulnerabilities. The 15-minute local test delivered 9,000 of 9,000 samples with zero request errors, p95 of 971 ms and maximum of 2,512 ms. See [testing](../testing.md).
- Desktop emulation leaves physical installation, updates on phones, assistive technology review, native Urdu editing and independent security review open. Exports, source records, technical messages and audit details can retain English. No field readiness is implied.

Next prepare a local, repeatable evaluation, final report and demonstration for Milestone 10.

## Milestone 8

Milestone 8 builds on 28f3a50. M11 adds operational dashboards, response indicators, ambulance utilization, hospital performance, filtered historical reports, PDF and Excel downloads and a four-policy disruption evaluation. Migration 008 persists owner-scoped snapshots. Reports use one row per original case and keep study outcomes separate.

### Verification

- The first snapshot test exposed a PostgreSQL array serialization error. Explicit JSON encoding fixed it. An ambiguous ST_Project overload in the new labelled test was resolved by typing the distance and bearing. The production dependency audit initially reported ExcelJS transitive issues. Pinned unzipper and uuid overrides brought npm audit --omit=dev to zero reported vulnerabilities.
- Setup and both Python forecasting tests passed. With TEST_FORECAST and TEST_ROADS enabled, npm.cmd run check passed lint, 19 Node test results without skips and the Next.js production build. Tests covered ownership, duplicate retries, filters, empty periods and immutable history.
- Edge completed the six-role workflow, reloaded a saved report, paged through disruptions and downloaded both formats. Report 1 included 25 original cases and 19 observed arrivals. A separate reader reconciled daily totals, arrival counts, declines and all 80 paired rows in the ten-sheet workbook. The 15-page PDF was parsed and representative pages rendered. Local previews and downloaded reports stay ignored.
- The [evaluation](../research.md) compares 20 matched seeds under baseline, surge, closure and outage. Six-minute coverage improved under D across all four. Closure increased the unserved share by 0.47 percentage points. Nine synthetic candidate pairs yielded 75% precision and 60% recall, a boundary check only.

### Limits and next task

Historical snapshots preserve status when generated. Missing arrival events remain unavailable. Export generation runs in memory and has not been load-tested. The study uses a small fictional fleet and one forecast profile. Next implement English and Urdu RTL, then verify installation, reconnect behavior and performance on physical devices.

## Milestone 7

Milestone 7 builds on 46f8d96. Migration 007 adds the standby registry, review decisions, shift-linked driver orders and matched studies. M08 covers forecast-weighted repositioning, site management, geographic coverage maps, gap warnings, joint assignment recommendations, dispatcher review and a four-policy comparison. The six dashboards and the earlier A/B exercise lab remain available.

### Verification

- Applied migration 007 and repeated setup. The first lint run flagged the policy timer. Importing the Node performance API fixed it. With TEST_FORECAST and TEST_ROADS enabled, npm.cmd run check passed lint, all 17 Node results and the production build. Both Python forecasting tests passed.
- The API suite covered a changed position, duplicate approval, rejected plan, inaccessible orders, simulated arrival, decline, capability constraints and assignment preemption. A late driver arrival after emergency dispatch returned 409. The optimizer retained positions when no feasible solution existed.
- Edge completed all six roles. Study 1 used forecast 3, seed 42. A dispatcher rejected a proposal, pinned Central station and approved RG-01. The driver confirmed arrival. The browser checked both joint suggestions, multi-crew dispatch, hospital handover and separate guest retry. Desktop previews are in .local/previews/coverage.png and policies.png. Narrow dark mode was checked in Edge.
- The [study report](../research.md) compares 20 matched runs of 500 synthetic calls each. D improved six-minute coverage by 3.58 percentage points over C at an extra 55.08 empty km per run. The p90 difference was +2.25 seconds with an interval from -18.95 to +23.25 seconds. Coverage fell in several zones.

### Limits and next task

The bounded exact planner accepts up to four available units, eight enabled sites and the first twelve verified slots. It uses a six-minute default, twelve-minute minimum service radius in travel time and two moves per shift. The experiment is synthetic with a frozen forecast profile, an overloaded fleet and no live traffic. Milestone 8 subsequently added reporting, exports and A-D sensitivity checks. Physical devices remain unverified.

## Milestone 6

Milestone 6 builds on b7d1dd3. M07 adds seeded synthetic histories, hourly aggregation by zone, a weekday-hour baseline, gradient boosting, selection by validation MAE, an interactive past and forecast map and saved forecast error reports. The ten simulation sites and 11 weeks of hourly counts produce 18,480 observations. Training uses eight weeks, validation two and testing one. No operational incident is used. A short-lived local Python worker runs through Express. No persistent AI port is needed.

### Verification

- The first Windows npm command failed to resolve a forward-slash executable path. Corrected the script and repeated forecast:setup. pip check found no broken dependencies. During installation, an unavailable worker returned 503 with zero persisted forecasts.
- Both Python tests passed, including changed future observations and a zero-demand tie. The road-only regression run passed 12 Node results with the optional training test skipped. With both TEST_FORECAST and TEST_ROADS set, npm.cmd run check passed lint, 13 Node results without skips and the production build. The integration suite exercised duplicate concurrent requests, role denial, audit and socket delivery, deterministic snapshots and independent held-out error calculations.
- Edge trained and reopened seed 42 as different roles, received the saved-run notification, toggled history, replayed an observed hour and checked all ten error rows. A mobile screenshot revealed missing polygon areas from floating-point comparisons against the same site. The renderer now skips self-comparisons. A regression check verified ten nonempty polygons with combined area equal to the map. Desktop and dark mobile previews are in ignored .local/previews. The six-role regression passed through duplicate review, two crews, referral decline and acceptance, handover, guest retry, release and access denial.
- Seed 42 selected boosting for seven zones and averages for three. Test MAE was 0.8659 for averages, 0.8558 for boosting and 0.8644 for validation selection. The unobserved hour starting 23 March 2026 at midnight PKT had 11.21 expected fictional calls across all zones. These are demonstration results.

### Limits and next task

The historical clock, zone boundaries and activity patterns are synthetic. Saved runs replay fixed estimates. They do not update from incoming reports. The test period is for retrospective inspection. Physical devices and real-world validity remain untested. Next implement M08 joint allocation and standby planning with human review, coverage constraints, move limits and matched held-out comparisons.

## Milestone 5

Milestone 5 builds on 7458bc1. Migration 005 and the dispatcher dashboard add proximity and time checks, reversible duplicate review, independent ambulance assignments and a casualty resource ledger. The dispatcher confirms a count at verification and assigns one mission per casualty. A seeded Python generator, saved playback with disruptions and matched A/B analytics run separately from the operational queue. All data used here is fictional.

### Evidence

- npm.cmd run setup reused the local PostGIS, Redis and OSRM containers. With TEST_ROADS enabled, npm.cmd run check passed lint, 11 Node test results with no skips, and the Next.js production build.
- Edge exercised all six roles. Exercise 4 branched a saved 30-call run with unit 1 unavailable. Report 17 was merged into 16, restored and merged again. RG-20 finished mission 18 without transport while RG-01 was still active. References 16 and 17 both showed Response in progress, then Closed after the hospital workflow and readiness. Guest retry 19 closed separately. Local screenshots are under .local/previews.
- The initial four-landmark fixture produced identical policy choices. A controlled example now verifies that the nearer unit can have the slower route. With ten call locations and seed 42, a local 500-call replay had 86 differences in ordered unit lists. Two repeated runs matched and three disruptions preserved the tested baseline prefix. These checks do not establish policy superiority.
- An early Edge run hit a scenario service error while the running API had an older matrix definition. Restarting with matching generator and matrix resolved it. Another run matched GPS text in historical cases. The browser test now checks only the live fleet panel.

### Limits and next task

Counts and common equipment requirements are fixed at verification. The 150 m and ten-minute duplicate rule needs labelled precision and recall testing. The simulation uses fixed bases, a single disruption window, synthetic service times and a bounded road extract. Physical devices, full study runs and relocation remain outstanding. M07 followed in Milestone 6.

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
- One transfer reserves one resource. Milestone 5 added multi-unit incidents. Field testing remains pending.

## Project references

[Setup, commands and folder tree](../../README.md) · [Environment readiness](../environment.md) · [Architecture, permissions and state diagrams](../architecture.md) · [Proposed ERD](../database.md) · [API endpoints](../api.md) · [Test procedure](../testing.md) · [Research](../research.md) · [Roadmap](roadmap.md)
