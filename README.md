# RescueGrid

A local academic simulation of ambulance coordination in Faisalabad, Pakistan. Use fictional data only. **This app cannot summon help.**

## Run in Windows PowerShell

Start Docker Desktop, wait for Linux containers to be ready and run the following commands. On a fresh checkout run setup once. It generates random local passwords when .env is missing. If you manually created .env, fill in the empty values first.

```powershell
Set-Location D:\Projects\RescueGrid
npm.cmd run setup
Get-Content .env | Select-String '^DEMO_PASSWORD='
npm.cmd run dev
```

Open [RescueGrid](http://127.0.0.1:3000) using the exact host shown. The [readiness endpoint](http://127.0.0.1:4000/health/ready) checks both stores. On subsequent runs just use npm.cmd run dev from this directory. Using npm.cmd also works when PowerShell blocks npm.ps1.

## Try an incident

Use three independent tabs. Select the role at sign-in and enter only the value after DEMO_PASSWORD=. The sign-in form supplies the address automatically. The six addresses use citizen, dispatcher, driver, paramedic, hospital or admin followed by @rescuegrid.test. Do not publish this file or share the password. Seed reruns leave existing hashes untouched.

1. Open [/driver](http://127.0.0.1:3000/driver), choose a simulated standby position for RG-01 and start a shift. Update its position during the shift to see the dispatcher marker move.
2. Open [/citizen](http://127.0.0.1:3000/citizen) or [guest reporting](http://127.0.0.1:3000/report). Choose a test location, tap a map pin or allow a one-time GPS reading. Confirm the marker, landmark and count before submitting. Guests should save the private link and open Track incident. Anyone with the link can read that case's status for 24 hours.
3. In [/dispatcher](http://127.0.0.1:3000/dispatcher), choose the reference in the queue or click its map marker. Check the details, verify the report and assign RG-01. The shift must be active and the unit free.
4. In the driver tab acknowledge the mission. Check the status in the reporting tab. End the simulation from dispatch and end the shift as driver. History remains in PostgreSQL.

**Location privacy** — Use synthetic points for demonstrations. A submitted GPS point persists locally. The MapLibre map uses a simulated grid by default. Load OSM streets sends requests for the visible area to OpenStreetMap. Avoid this option for sensitive locations. Driver positions are manually simulated. No driver device tracking runs. If WebGL is unavailable the app offers a basic coordinate grid.

Only the first three roles have operational controls. The other dashboards demonstrate access control. To install, use the download button when offered or your browser's install menu. Offline navigation shows a fallback. Reconnect before retrying a submission in the same open form.

## Commands

| npm.cmd run | Purpose |
|---|---|
| setup | Create missing .env, install locked local dependencies, wait for Compose, apply migrations and insert missing demo accounts |
| dev | Start or reuse infrastructure, migrate, seed and supervise the API and Next.js together |
| dev:web | Next development server only on 3000 |
| dev:api | Express only with watch on 4000. Requires running infrastructure and migrations |
| infra:up | Create missing environment and wait for healthy PostgreSQL and Redis |
| infra:down | Stop and remove this project's containers and network, retaining named volumes |
| db:migrate | Apply only outstanding SQL files in name order |
| db:seed | Migrate and insert demo identities and the initial driver unit without resetting saved cases |
| test | Run isolated API integration tests against running Compose services |
| lint | Check JavaScript and JSX with ESLint |
| build | Compile production Next.js routes |
| check | Lint, integration tests and build, stopping on failure |
| stop | Stop processes launched by dev. Infrastructure stays available |

Use Ctrl+C to end foreground development. Run infra:down separately to conserve RAM. The app does not start the optional Python services.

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
    ai/                   optional FastAPI entry point
    simulation/           deterministic fictional calls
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
