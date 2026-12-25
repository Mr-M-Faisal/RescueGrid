# Environment configuration

Use a private working directory. Keep the repository root as the working directory for every npm command, even when starting the API and web app separately.

## Development

The project setting in `.npmrc` stores downloads under `.local/npm-cache`. Run `npm.cmd config get cache` from the root to check the effective path. The API and research tools use the same shared `.local/venv`. Keep it in place when moving caches.

Run `npm.cmd run infra:up` with Docker Desktop running. If the root environment file is missing, this command uses [development.env.example](../deployment/docker/development.env.example) to create it and fills the password fields with independent random values. It leaves an existing file unchanged.

| Setting | Purpose |
|---|---|
| POSTGRES_USER and POSTGRES_DB | Local database user and database name, shared by Compose and Express |
| POSTGRES_PASSWORD | Local database login, fixed at first initialization |
| REDIS_PASSWORD | Local session store password |
| DEMO_PASSWORD | Initial password for seeded, fictional users |

Keep `.env`, TLS keys, maintenance credentials and database exports outside Git. Preserve the environment file alongside its matching volumes. Existing accounts keep their passwords on subsequent seeds. A changed environment file alone cannot rotate the password stored in PostgreSQL.

Use Node 24, npm, Docker Compose with Linux containers, and a Python virtual environment for the pinned [forecast packages](../ai-engine/forecast.txt). The [original Windows inventory](internal/windows-baseline.md) records the development machine at project start. For local test dependencies and flags see [verification](testing.md).

## Hosted exercise

Production uses mounted secrets and private settings under `.local/production`. Keep these separate from demo credentials. Use the [release guide](deployment/release.md) for initialization, [EC2 instructions](deployment/ec2.md) for host configuration and [operations guide](deployment.md) for TLS. Never put private values in public Next.js variables.
