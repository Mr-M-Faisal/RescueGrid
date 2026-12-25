# Pre-merge verification

Tested locally on 25 December 2026. The baseline was clean main at `227253ee45cd109507e5461bba82b5bad60b2a0e`. The candidate is the uncommitted `refactor/project-structure` working tree. Its 153 non-Markdown files match the tested copy byte for byte. SHA-256 over each tracked path, NUL, file bytes and NUL in Git order was `b081f735ff26b7cde002540c389aca70f78aa107f0ab52d5e21561cda86e37c0`.

Windows 10 x64, Node 24.21.0, npm 11.19.0, Python 3.14.3, Edge 159.0.4402.78, Docker Engine 29.10.2 and Compose 5.8.1. Baseline and candidate used separate synthetic databases and Compose projects. The baseline reused installed dependencies. The candidate installed 483 packages using offline npm ci. Both used the same local Python environment and road graph. Logs and synthetic captures stay in ignored `.local/test-results/pre-merge/`. Keep this directory private. It contains disposable credentials and database copies.

## What moved

| Original | Current | Purpose and evidence |
|---|---|---|
| apps/web | frontend | Group maps, accounts, reports, layout and dashboard components. One role segment and one sign-in remain. |
| apps/api/index.js | backend/src/server.js and app.js | Separate process startup from Express registration. Session verification, current-account lookup and socket rooms have dedicated modules. |
| apps/api domain files | backend/src/config, routes and services | Keep transactional operations with their existing handlers. The comparison matched 40 literal route registrations and 45 event or room registrations. |
| packages/contracts | shared/contracts | Keep roles and policy consistent across callers. |
| services/ai and services/simulation | ai-engine and simulation | Separate the forecast worker from scenario generation, algorithms, experiments, reports and frozen inputs. |
| deploy, release scripts and infra notes | deployment and docs/deployment | Keep AWS, Nginx and operator tooling together. Development and research commands remain in scripts. |
| compose*.yaml | docker-compose.yml, docker-compose.prod.yml and docker-compose.ec2.yml | Retain service names, project identities, volume keys, images and ports. |
| tests | tests/unit, integration, research, e2e, performance and deployment | Preserve test assertions and separate test entry points. |
| PROJECT_STATUS.md, ROADMAP.md and deployment audit | docs/internal | Preserve historical results and old paths as dated evidence. Current guides live directly in docs. |

The original root grouped apps, services, packages, deploy and infra. The current [directory map](../../README.md#repository-layout) and [development guide](../development.md) describe the entry points. The single npm manifest, lockfile and all 11 SQL migrations remain unchanged. No original project data was migrated or inspected for this rehearsal.

## Local results

| Check and expected result | Baseline | Candidate | Result |
|---|---|---|---|
| npm run check with TEST_FORECAST and TEST_ROADS set to 1. Lint, tests and Next production build must complete | 41 passed, 0 skipped | 41 passed, 0 skipped | PASS |
| Development and private HTTPS startup | Baseline HTTPS passed | Root development and loopback HTTPS passed | PASS on repeat |
| npm run test:https with a loopback certificate. Signup, role boundaries, loss of connection, forecast, dispatch, handover, releases, reports, English, Urdu, offline and service worker updates | All five scripts passed | All five scripts passed on the final run | PASS on repeat |
| Python unittest discovery in the worker directory | 2 passed | 2 passed | PASS |
| npm run research:models, evaluate and test:research | Five evaluation files and six stable study files | All 11 files matched, 1,690 hourly values verified | PASS |
| npm run load -- --smoke, 50 vehicles, 150 socket deliveries, p95 below two seconds | 3,092 ms then 1,922 ms | 1,034 ms, zero errors | PASS on repeat |
| npm run test:render -- --smoke, 150 visible markers, p95 at most two seconds | 1,480 ms | 100 of 150 at 3,061 ms then 150 of 150 at 1,241 ms | PASS on repeat |

The Node suites took 61.3 and 105.9 seconds. Next compilation took 74 seconds and approximately 2.4 minutes respectively. The candidate ran alongside a cold Docker build. These wall times are observations on a constrained shared laptop. They cannot isolate a code-related slowdown. The smoke tests do not establish sustained capacity.

## Browser and research evidence

The compiled CSS was identical at 157,810 bytes. The comparison checked the landing page in light and dark themes at 320, 375, 390, 430, 768, 1024, 1366, 1440 and 1920 pixels. Each dashboard was captured at 390, 768 and 1366 pixels with additional sign-in and simulation views. All 18 landing screenshots and the login image matched byte for byte. No horizontal overflow was measured. The first 390 px hospital capture caught a refresh, and the original citizen map was still loading. A second run waited for the account, form and map. All 19 settled dashboard and simulation pairs had matching dimensions. Between 0.00471% and 0.05778% of pixels differed by more than eight levels in any RGB channel. Timestamps change between runs. This comparison does not prove every animation frame or live map state identical.

At 360 and 1366 pixels all four scenarios showed ten zone bars and five measures. Both frozen evaluation screenshots and all five output files were identical. The candidate reproduced the manifest and all 1,690 forecast values. The six deterministic 500-run study artifacts were byte-identical. The trace starts with `ddef0bd9ca67bd14`. Timing data, generated PDFs and interactive HTML containing timing data differed. The comparison excludes timing and document metadata from the deterministic claim.

## Release checks

Bash syntax passed for all three LF shell scripts. The scripts retain their original 100644 Git modes and run through Bash. The renewal installer sets executable permissions. YAML parsing passed for CI, release and SSM. cfn-lint passed the EC2, Lightsail and release role templates. The allowlisted package contained 131 files. The graph and local Compose preflight passed. Staged paths and tracked contents were checked for environment files, keys, common token patterns and private local user paths. No matches were found.

Both Docker builds passed using local tag rgref227. API size was 1,926,186,005 bytes and web size was 1,667,636,827 bytes before accounting for shared layers. Loopback promotion took 81 seconds. Nginx syntax, TLS, WSS, six sign-ins, closed registration, concurrent exercise limits, forecast, referral, handover, guest retries, restricted grants, log checks and mobile admin access passed. The copied backup restored successfully. Before and after database restart the restored counts were 11 migrations, 11 users, 2 incidents, 2 reports and 1 assignment. Local monitoring reported Healthy 1 and BackupFresh 0 with the expected exit 1 because no S3 upload took place. A second tag with identical image contents promoted and rolled back successfully. The API restart preserved both incidents. This tests switching, not cross-version compatibility. The six rehearsal services used about 258 MiB in one light-load Docker snapshot. This excludes the operating system, peak training and builds. Retain the existing amd64 t3.medium starting point with two vCPUs, 4 GiB RAM and 40 GB encrypted gp3. Build elsewhere and measure peak memory before choosing capacity.

## Failures, corrections and limitations

- **P2, baseline load**. Run `node tests/load.js --smoke` on main with the synthetic stack. All 150 arrived without errors, but p95 exceeded 2,000 ms while Edge captures and installation overlapped. A repeat without those two tasks passed. The cause was not isolated. The threshold in [load.js](../../tests/performance/load.js) is unchanged.
- **P3, local instrumentation**. Adding a temporary visual test to the candidate copy triggered ESLint no-undef for innerWidth. Using window.innerWidth in that helper restored a passing full check. No application change was necessary.
- **Isolation guard**. The original rehearsal name already owned a database volume. The preflight correctly refused a different name. Only the disposable copy pinned the preflight and log reader to the new name rg-refactor-227. The tracked safety guard retains its original value.
- **P1, fixed test import**. Run npm run test:https after the initial move. The final language script failed with ERR_MODULE_NOT_FOUND because a Next alias reached the Node test runner. [bilingual.js](../../tests/e2e/bilingual.js) now imports the Urdu module by relative path. Standalone lint passed. The final HTTPS run passed all five scripts, including all six Urdu dashboards.
- **P2, intermittent reconnect**. During parallel development and Docker builds, the [disconnect test](../../tests/e2e/disconnect.js) timed out after 30 seconds waiting for Live updates. It passed on the first and subsequent full run. The cause is unproven.
- **P2, marker timing**. Run npm run test:render -- --smoke during a Docker image export. The [marker test](../../tests/performance/render-load.js) first observed 100 of 150 markers at 3,061 ms p95. Repeating after image builds finished passed without any assertion changes. Avoid compiling during timing measurements. Repeat sustained tests on target hardware.
- **P2, development startup**. The nested clean copy's cold webpack compile failed to serve the page within repeated 120-second requests while the web image built. It was stopped after over five minutes. Next warned about multiple lockfiles in nested copies. From the actual repository root, the supervisor started with the isolated environment and Compose file. Edge passed the landing page, registration form, driver login and live dashboard checks. The nested startup delay remains unexplained.
- **Not tested**. Physical installation, OS lock, GPS hardware, real radio loss, public DNS and TLS, AWS identity, ECR promotion, SSM execution, live metrics, off-site S3 recovery and remote Actions require separate verification. No sustained 15-minute run was repeated.

## Decision

**Ready to merge with documented minor limitations**, subject to owner review. The structure is verified locally with the timing and device limitations above. **Ready after required environment configuration** for a controlled AWS rehearsal. Restage the reviewed archive and matching deployment contract, configure host access, approval gates, backups, monitoring and DNS, then verify live behavior before presenting.

See [test commands](../testing.md), [deployment checks](../deployment/ec2.md) and [operating instructions](../deployment.md). No push, merge, external release or cloud deployment was performed.
