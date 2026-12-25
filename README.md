# RescueGrid

A local academic simulation of ambulance coordination in Faisalabad, Pakistan. Use fictional data only. **This app cannot summon help.**

## Milestone 19 · EC2 and production automation

The [EC2 guide](docs/deployment/ec2.md) covers a private six-role demo, graph verification, CloudFormation, OIDC, ECR, SSM, backup recovery, CloudWatch and CloudPulse. The [deployment audit](docs/deployment-audit/README.md) records the earlier baseline. **No AWS deployment has been performed.** Pushes run validation only. A release requires manual dispatch, opt-in and configured environment approvals. The EC2 deployment uses the same Next.js app and Express API. Do not commit .local files, cloud sessions, road data or generated packages.

## Milestone 18 AWS configuration

Use the [Lightsail staging guide](docs/deployment/aws.md) to prepare the private archive and review the CloudFormation template. Creating resources can incur charges. HTTPS starts restricted to the presenter's IP. The AWS instructions require a separate hostname and fresh credentials on the server.

## Milestone 17 deployment

The [release runbook](docs/deployment/release.md) covers backup verification, a separate Compose stack, restricted credentials, HTTPS and WSS, health checks and rollback. Use the default private loopback bind for rehearsal. The commands below still run the original development setup. A public domain, real emergency use and physical device validation are outside this rehearsal.

## Milestone 16 presentation rehearsal

Open **Simulation lab · Replay and analytics** as dispatcher or administrator. Select **Compare two calls** with seed 42. Switch the first crew and use **Next event** to show a lost signal, stale position, capacity change and referral. Open **Isolate standby placement** to compare the same two calls under C and D. The [rehearsal guide](docs/demo.md#two-call-rehearsal) explains the two separate comparisons. The map uses local OSRM.

After forecast setup, `npm.cmd run research:models` rebuilds both models for each zone and checks 1,690 forecast values. The fitted models stay in `.local/models`. With Edge installed, `npm.cmd run test:research` produces a printable baseline briefing in `.local/research/briefing.pdf`.

## Offline research briefing

Run `npm.cmd run research` and open `.local/research/defense.html` for nine offline slides, five policies, five conditions and the duplicate study. Use the arrow keys or print all slides for the selected condition. The [presentation guide](docs/demo.md#offline-research-briefing) connects the six dashboards to the [four research questions](docs/research/final-report.md#answers-to-the-four-research-questions).

## Reproduce the local study

Run `npm.cmd run evaluate` with Node 22.13 or later to generate a standalone interactive comparison, Markdown summary and three CSV files in `.local/evaluation`. Open `comparison.html` in a browser. The frozen study runs without a database, credentials or live routing. See the [final report](docs/research/final-report.md), [demonstration](docs/demo.md) and [reproduction notes](docs/research/README.md).

## Run in Windows PowerShell

Start Docker Desktop, wait for Linux containers to be ready and run the following commands. On a fresh checkout run setup once. It generates random local passwords when .env is missing. If you manually created .env, fill in the empty values first.

```powershell
Set-Location D:\Projects\RescueGrid
npm.cmd run setup
npm.cmd run routing:setup
npm.cmd run forecast:setup
npm.cmd run dev
```

Before sharing the screen, look up the generated demo password privately in the local environment file. Do not show credentials, personal information or tracking links on the projector. For the full verification sequence see [release checks](docs/testing/README.md#release-checks).

Open [RescueGrid](http://127.0.0.1:3000) using the exact host shown. The [readiness endpoint](http://127.0.0.1:4000/health/ready) checks both stores. On subsequent runs just use npm.cmd run dev from this directory. Using npm.cmd also works when PowerShell blocks npm.ps1.

## Accounts and access

Start the current version with `npm.cmd run dev` or run `npm.cmd run db:migrate` before a separate HTTPS launch. Migration 011 retains the seeded identities, current resource links and case history. Older sessions need a fresh sign-in.

1. On the sign-in page select **Create citizen account**. Enter a fictional alias and a unique test password of 12–128 characters. The generated address ends in `@citizen.test`. Sign in with **Registered account**. Public signup grants citizen access only.
2. Open **Change password** on any dashboard to replace the current password and end that account's sessions. Use the new password next time. This local simulation sends no email and has no remote reset service.
3. As admin, open **Accounts and access**. Use **Provision staff** to create a dispatcher for the simulation network or another hospital administrator for a selected facility. These addresses end in `@staff.test`. Use individual test passwords.
4. Use **Create fleet organization** to add a provider. Select it in **Resource registry** when creating an ambulance and its driver and paramedic. Citywide is unrestricted within the exercise. West covers longitudes below 73.1° E and East starts at 73.1° E. These fictional areas limit shift starts, new scene assignments and proposed standby sites. GPS updates and ongoing transport can cross the line.
5. Search by account, organization or role. **Suspend** ends access across sessions. **Restore access** requires a fresh login. End the crew's shift first and keep at least one hospital account enabled. System administrators are protected.
6. **Account settings** controls public signup and the lifetime of new sessions, from 1 to 24 hours. Existing sessions keep their original expiry. Actions appear in the operations audit.

Seeded accounts and registry-generated staff start with the local shared demo password. Keep the exercise on a trusted network. Anyone who knows that password can sign in to unchanged demo accounts, including the administrator. Use fictional data only.

## Language, installation and recovery

For a shared phone and laptop demonstration, use [local HTTPS setup](docs/deployment/README.md#shared-https-demonstration). The production build serves the app, API, downloads and live updates on one origin. The development addresses above only work on the development machine. Run `npm.cmd run db:migrate` on existing installations before starting the new API.

Choose **اردو** or **English** in the header. The interface changes direction in place and remembers the preference on this origin when storage is available. Use the download icon for installation or browser-specific guidance. The app needs a successful first visit for its public offline page. The interface includes a skip link, keyboard focus indicators and reduced-motion support.

If the connection drops, leave the tab open. The dashboard pauses actions until it can fetch a fresh authorized view. A report whose receipt is uncertain must be retried in the original form. Closing or reloading the tab discards unsent entries. Private records are never available from the offline page. User-entered content, identifiers, audit details and generated PDF and Excel documents retain their original language.

### Review a report and coordinate referrals

Run `npm.cmd run db:migrate` before restarting an existing installation. Milestone 12 adds migration 010 and keeps the six dashboard routes.

1. Report a fictional **Fire**, **Flood** or **Industrial accident** for review. Dispatchers can close these cases without sending an ambulance. Other categories retain the normal verification workflow.
2. Before verification, choose **Ask reporter for landmark**. The citizen can reply in Mission records. A guest can use the private link for up to 24 hours. Anyone holding that link can answer the question, so keep it private.
3. Check the proposed landmark. Expand **Correct location**, pick a confirmed exercise landmark and apply it. The dispatcher sees the original and corrected points. A reply alone never moves the pin. Toggle **Show hospitals and standby stations** to reduce map clutter.
4. As hospital staff, publish free counts and select the services taking referrals. A paused service can retain a positive count. Paramedics see the age of each capacity report, including excluded destinations. Refresh inventory before 15 minutes elapse.
5. Dispatchers can open **Referral review** after a decline or expiry. Check the incident and coordinate with the crew before marking the entry reviewed. The paramedic chooses whether to request another destination.

### Recover a mission

If a driver cannot accept a new mission, open **Unable to respond**, enter a fictional reason and choose **Decline mission**. **Report breakdown** also works after acknowledgement and before arrival at the scene. The mission remains reserved and cannot advance while the issue is open.

In **Simulation inbox**, the dispatcher can select **Review mission**, then **Release for reassignment**. Enter the reason and confirm the vehicle. Release returns this casualty to the verified queue and ends a broken vehicle's shift. Refresh the replacement unit's position and confirm a new assignment. **Mark read** dismisses a notification without changing a mission. Neither the timer nor the driver chooses a replacement automatically.

## Routing and additional demo resources

Run routing:setup once for local road times. It downloads a bounded central Faisalabad extract, prepares the OSRM driving graph on D and probes a route. Afterward dev starts the routing container automatically. Without a graph, dispatch requires a manual reason and routes remain unavailable. See [routing operations](docs/deployment/README.md).

Sign in as admin to register ambulances with crew skills and equipment, or hospitals at simulated landmarks. Read the generated addresses in the registry. Choose **Registered account** at sign-in with that address and the local demo password. Each new ambulance gets a driver and paramedic. Each new facility gets its own manager.

To compare units, start RG-01 at D Ground and RG-20 at Clock Tower using driver-rg-20@rescuegrid.test in a separate tab. Refresh both positions before assignment. Verify a report near Clock Tower with no requirements to compare times. Select monitor on another report to see RG-20 excluded. Use the reason field to choose a slower eligible unit. Publish free counts at both facilities to compare destinations. Travel times are fictional exercise estimates with no live traffic or response delay.

## Compare dispatch choices

Verify an ambulance report as dispatcher. **Next-call coverage** shows the fastest road route and a second, coverage-aware suggestion when a saved forecast and a local road matrix are available. Every eligible unit shows the extra road seconds, newly uncovered zones, expected calls at risk and any new gaps beyond twelve minutes.

1. Expand **Compare zone impacts**. Choose a candidate. Switch between **Before dispatch** and **After dispatch**. Select a zone on the map or in the keyboard-accessible list to compare its nearest available vehicle and travel time.
2. Check **Forecast #** against the latest saved synthetic run. A missing forecast leaves demand blank. The exercise adds 60 seconds per expected next-hour call losing six-minute coverage to the travel time and considers at most 90 extra travel seconds for the second suggestion. These are demonstration assumptions. The road-time list keeps its original order.
3. Confirm the fastest eligible route, or enter a reason for a different choice or a manual assignment. Review **Assignment rationale** while the mission is active. Check the position sample time. When the fleet changes, the previous options clear until a new comparison arrives. Review the new plan before confirming. Route or forecast outages never create an estimated arrival of zero.
4. For several incidents, use **Coverage and standby planning**. Joint matching prioritizes separate incidents, then additional casualty slots. Each confirmation is independent. Recalculate before confirming the next pair. The first twelve verified slots are considered. The panel explains unmatched and deferred slots. Five to eight eligible units allow joint dispatch only. Larger fleets use individual dispatch.

See the [calculation and limitations](docs/research/README.md#live-dispatch-comparison) and [rehearsal](docs/demo.md#next-call-coverage-rehearsal).

## Coordinate multiple crews

Submit two fictional reports in the same category within 150 metres and ten minutes. In **Duplicate review**, compare the location and casualty estimates. Keep independent reports separate or merge a witness into the earlier case. Undo restores the original submission. Each reporter retains their own tracking reference.

Verify the original and confirm two casualties. Choose each casualty in turn and assign a different eligible ambulance. The ledger tracks outstanding requests, active missions, referral decisions and releases. Both crews must confirm readiness before the public status closes.

## Run an isolated simulation

Install Python 3 on PATH as python. The generator uses the standard library. With local routing running, open **Simulation lab** as dispatcher or admin. Choose a seed, 2 to 500 calls and 2 to 4 vehicles. Step through the calls or play at up to 10x speed. Branch at a selected call to simulate delay, unit loss or blocked access. Show final results to compare distance and road-time policies. Saved runs can be reopened without routing. See the [evaluation assumptions](docs/research/README.md).

## Forecast fictional demand

Run `npm.cmd run forecast:setup` once on Windows with Python 3.14 on PATH. This creates a project-local environment and installs pinned research packages. No pretrained weights, patient records or external data feeds are used.

1. Sign in as admin, open **Demand forecasts** and choose **Train and compare** with history seed 42.
2. Open the saved run as dispatcher. Select a map zone or use **Inspect zone** to compare its next-hour estimate, weekday average and last 24 hours of calls.
3. Move the forecast origin back into the held-out week. Toggle **Past calls** and **Forecast** to compare the previous completed hour with the next hour. The replay also shows the observed outcome for the forecast hour when available.
4. Open **Forecast error report and training period** to inspect model selection, dates and held-out errors. The synthetic clock uses Pakistan time. Geography and counts are illustrative. Forecasting cannot assign or move a vehicle.

## Review fleet coverage and repositioning

Run local routing and train a saved forecast first. Open **Coverage and standby planning** on the admin or dispatcher dashboard. Everything runs against fictional simulation resources.

1. As admin, open **Manage standby sites**. Six sites are seeded. Register a point inside the local road extract or enable and disable existing sites. Up to eight can be active.
2. Start a driver shift at Clock Tower. Refresh the simulated position before planning. The location expires after 30 seconds for new decisions.
3. As dispatcher, select a planning forecast and travel target. Choose **Analyze coverage**. Switch between current and proposed maps and inspect each zone. Check lost coverage and move distances. A red cell indicates that the minimum coverage requirement fails.
4. Pin a destination such as Central station or choose to stay. The planner recalculates the other moves. Approve the proposal or reject it. An infeasible plan retains current positions.
5. As driver, decline the request or confirm simulated arrival. Emergency assignment takes priority. With multiple verified missions the dispatcher can also preview a joint match and confirm each assignment. Refresh after each decision.
6. As admin, choose **Compare four policies**. Allow four or more enabled sites. Both roles can open saved studies, inspect paired results and compare six-minute coverage by zone. The [study protocol and results](docs/research/README.md) describe the trade-offs.

## Generate a report

Open **Analytics and reports** as a dispatcher or admin. Choose an inclusive date range in Pakistan time, a reporting zone, category or status. Leave the filters empty to include all original cases. Select a saved research study to include paired disruption results. Without a study the report includes the latest forecast errors if available.

1. Choose **Generate report**. The snapshot records one case per original incident, regardless of witness count or number of ambulances. Inspect queue length, response times and daily totals.
2. Open **Case history**, **Ambulances** or **Hospitals** for the selected cases. An unavailable observation appears as a dash.
3. Open **Disruptions**, **Zone coverage** and **Paired runs** for the four-policy study. Research inputs remain independent of the case filters.
4. Download the PDF or Excel workbook. **My saved reports** reopens your last 100 snapshots. Changing filters leaves the displayed results intact until you generate a new report.

Run npm.cmd run setup on an existing checkout to apply migration 008 and install the local export libraries. Generating a new report from an existing study needs no external data service. Keep downloads private and out of Git.

## Try an incident

Use separate tabs for each role. Select the role at sign-in and enter only the value after DEMO_PASSWORD=. The sign-in form supplies the address automatically. The six addresses use citizen, dispatcher, driver, paramedic, hospital or admin followed by @rescuegrid.test. Do not publish this file or share the password. Seed reruns leave existing hashes untouched.

1. Open [/hospital](http://127.0.0.1:3000/hospital). Publish free beds, ICU beds and ventilators for Canal Simulation Hospital. Use fictional counts only.
2. Open [/driver](http://127.0.0.1:3000/driver) and start a shift. Choose **Share live GPS** only if you want to share a point in the exercise area. Otherwise select a simulated position and use **Update position**. Positions expire for assignment after 30 seconds.
3. Open [/citizen](http://127.0.0.1:3000/citizen) or [guest reporting](http://127.0.0.1:3000/report). Submit a fictional incident and keep the guest link private.
4. In [/dispatcher](http://127.0.0.1:3000/dispatcher) review and verify the report. Assign RG-01. If stale, refresh its position from the driver tab. As driver acknowledge, depart and mark arrival.
5. In [/paramedic](http://127.0.0.1:3000/paramedic) request a resource. As hospital staff accept it, or decline with a reason and have the crew submit another request. A documented no-transport outcome is also possible at scene.
6. Once accepted, start transport and mark hospital arrival as driver. Submit the generated simulation handover as paramedic, then confirm receipt as hospital staff. As driver confirm readiness to release the ambulance and close the incident. End the shift.
7. Expand the incident timeline or open [/admin](http://127.0.0.1:3000/admin) for the operational audit.

**Location privacy** — Use synthetic points for demonstrations. A submitted GPS point persists locally. The MapLibre map uses a simulated grid by default. Load OSM streets sends requests for the visible area to OpenStreetMap. Avoid this option for sensitive locations. Driver GPS is opt-in during a shift and stops when the tab is hidden. Restart sharing explicitly on return. Dispatch retains the last point until replaced or the shift ends. If WebGL is unavailable the app offers a basic coordinate grid.

All six roles have dedicated controls or read-only views. To install, use the download button when offered or your browser's install menu. Offline navigation shows a fallback. Reconnect before retrying a submission in the same open form.

## Commands

| npm.cmd run | Purpose |
|---|---|
| setup | Create missing .env, install locked local dependencies, wait for Compose, apply migrations and insert missing demo accounts |
| forecast:setup | Prepare the optional local forecasting worker in .venv |
| routing:setup | Prepare the local road network and verify a positive OSRM route |
| dev | Start or reuse infrastructure, migrate, seed and supervise the API and Next.js together |
| dev:web | Next development server only on 3000 |
| dev:api | Express only with watch on 4000. Requires running infrastructure and migrations |
| infra:up | Create missing environment and wait for healthy PostgreSQL and Redis |
| infra:down | Stop and remove this project's containers and network, retaining named volumes |
| db:migrate | Apply only outstanding SQL files in name order |
| db:seed | Migrate and insert demo identities and two units and hospitals without resetting saved cases |
| test | Run isolated API integration tests against running Compose services |
| lint | Check JavaScript and JSX with ESLint |
| build | Compile production Next.js routes |
| check | Lint, integration tests and build, stopping on failure |
| test:https | Run the [isolated HTTPS browser workflow](docs/testing/README.md#milestone-11-https-workflow) after building |
| stop | Stop processes launched by dev. Infrastructure stays available |

Use Ctrl+C to end foreground development. Run infra:down separately to conserve RAM. Express starts short-lived Python workers on demand. No additional web service is required.

## Repository guide

```text
RescueGrid/
  apps/
    api/                  Express, Socket.IO, guest reports, shifts and storage
    web/
      app/                App Router, theme, manifest and [role] routes
      components/ui/      JavaScript shadcn button
      lib/                class utilities
      public/             icons, service worker and offline page
  database/migrations/    versioned SQL
  docs/
    api/                  endpoints and live protocol
    architecture/         system, permissions and lifecycle diagrams
    database/             proposed ERD and implemented tables
    deployment/           loopback and storage
    research/             four-policy evaluation
    testing/              verification procedure
  infra/                  infrastructure notes
  packages/contracts/     roles and report values
  scripts/                Windows supervisor, setup and icon generation
  services/
    ai/                   demand worker, evaluation tests and optional FastAPI entry point
    simulation/           fictional calls, coverage optimizer and policy studies
  tests/                  integration and Edge browser checks
  compose.yaml            PostGIS and Redis
  package.json            root commands and dependencies
  package-lock.json       exact JavaScript versions
  eslint.config.js        lint rules
  .env.example            safe configuration template
  .gitignore, .npmrc      exclusions and local cache
  README.md, AGENTS.md, PROJECT_STATUS.md, ROADMAP.md
```

See [status](PROJECT_STATUS.md), [timeline](ROADMAP.md), [design](docs/architecture/README.md), [data](docs/database/README.md), [API](docs/api/README.md), [evaluation](docs/research/README.md), [tests](docs/testing/README.md) and [operations](docs/deployment/README.md).
