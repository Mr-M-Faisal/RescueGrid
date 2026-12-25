# RescueGrid

RescueGrid is an academic simulation of ambulance dispatch in Faisalabad. It lets a team follow a fictional incident from the first report to hospital handover, then replay the exercise to see how a different dispatch decision might have affected response time and fleet coverage.

**RescueGrid cannot summon emergency assistance.** Use fictional people, locations and resources throughout the exercise.

## How an exercise works

One progressive web app supports English and right-to-left Urdu, light and dark themes and six role-specific dashboards. The API checks each account's access. A dashboard URL alone grants no permissions.

| Role | What you can do |
|---|---|
| Citizen | Report an incident and follow its progress. Guests can also submit a report and keep a private tracking link. |
| Dispatcher | Review possible duplicates, verify locations, compare eligible crews and authorize assignments or standby moves. |
| Driver | Start a shift, share a simulated position or opt into GPS, acknowledge a call and record arrivals. |
| Paramedic | Review the assigned incident, request hospital resources and record handover. |
| Hospital | Publish capacity, decide referrals and confirm receipt. |
| Administrator | Manage accounts, organizations and resources, inspect the audit trail and run comparisons. |

## Architecture

```mermaid
flowchart LR
  Browser[Next.js PWA] <-->|HTTP and Socket.IO| API[Express API]
  API --> DB[(PostgreSQL and PostGIS)]
  API --> Cache[(Redis sessions)]
  API --> Roads[OSRM]
  API --> Forecast[Python demand worker]
  API --> Simulation[Scenario generator and policy comparisons]
  Simulation --> Roads
```

Next.js 16 and React 19 render the interface with Tailwind CSS, Motion and MapLibre GL. Node.js runs Express 5, Socket.IO and the JavaScript experiments. Python handles scenario generation and scikit-learn forecasting. In hosted mode Nginx serves the web app, API and sockets over one HTTPS origin.

## Repository layout

```text
frontend/          App Router pages, components, translations and PWA assets
backend/src/       API startup, routes, services, sessions and socket rooms
shared/contracts/  Shared roles, validation values and dispatch policy
database/          Ordered SQL migrations
ai-engine/         Forecast worker, evaluation and dependencies
simulation/        Scenarios, algorithms, experiments, fixtures and reports
deployment/        Local and production Compose, AWS, Nginx and startup scripts
tests/             Unit, integration, browser, performance, research and release tests
docs/              Guides, research results and internal history
```

## Run locally on Windows

Install Node.js 24 with npm, Docker Desktop with Linux containers and Python 3 with venv support. Use Microsoft Edge for the browser tests. Run commands from the repository root. The frontend and backend share a package manifest and lockfile.

```powershell
npm.cmd ci
npm.cmd run infra:up
npm.cmd run db:seed
npm.cmd run dev
```

Open [RescueGrid](http://127.0.0.1:3000) and check [API readiness](http://127.0.0.1:4000/health/ready). The first infrastructure start creates a private `.env` from the template if missing. Read the demo password privately. Keep the same credentials when reusing volumes. See [environment settings](docs/environment.md).

Docker Compose runs PostGIS and Redis. For road routing and forecast training, stop development with `npm.cmd run stop`, run `npm.cmd run routing:setup` and `npm.cmd run forecast:setup`, then restart development. These setup commands require downloads. See [development and exercise instructions](docs/development.md) for separate processes and a complete handover.

## Tests

With the infrastructure running and development stopped, run `npm.cmd run check` for lint, Node tests and a production build. The [verification guide](docs/testing.md) covers optional workers, a local TLS certificate, browser exercises, load tests and isolated container checks.

## Simulation and research

Open **Simulation lab** as an administrator or dispatcher to compare fictional calls. Use `npm.cmd run evaluate` for the frozen study or `npm.cmd run test:research` to generate the comparative experiments and verify the offline briefing in Edge. Results stay under `.local`. Read the [research protocol](docs/research.md) and [limitations](docs/research/final-report.md) before interpreting the results.

## AWS deployment

Run Docker commands from the repository root. The [production Dockerfile](deployment/docker/Dockerfile) and both production Compose files live in [deployment/docker](deployment/docker). See [Docker paths and build commands](docs/deployment/infrastructure.md) for the build context and volume layout.

The [EC2 guide](docs/deployment/ec2.md) describes the single-host Compose configuration, Nginx, TLS, release approvals, backups and monitoring. Review the [private rehearsal](docs/deployment/release.md) before preparing a host. Deployment requires separate configuration and explicit approval.

## Documentation

[Architecture](docs/architecture.md) · [API and events](docs/api.md) · [Database](docs/database.md) · [Operations](docs/deployment.md) · [Demo](docs/demo.md) · [Verification report](docs/testing/pre-merge-report.md)

## Project author

[Muhammad Faisal](https://github.com/Mr-M-Faisal)
