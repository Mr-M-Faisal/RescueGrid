# Local service boundaries

Run Compose from the repository root. The development project is named `rescuegrid`. The production files use `rescuegrid-production`. Keep those identities when reconnecting existing volumes. A different project name creates a different namespace.

Development publishes PostgreSQL on loopback port 5432 and Redis on 6379. The roads profile maps 5050 to OSRM port 5000. Start with `npm.cmd run infra:up` and check `docker compose --profile roads ps`. Stop the application with `npm.cmd run stop` and pause its dependencies with `docker compose --profile roads stop`.

See [local operations](../deployment.md) and the [private rehearsal](release.md) for storage, certificates and recovery.
