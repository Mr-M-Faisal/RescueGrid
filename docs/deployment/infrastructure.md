# Local service boundaries

## Production builds

From the repository root, build both targets with a unique local tag. The final dot keeps the build context at the root, where `.dockerignore` limits which files enter the build.

```powershell
docker build -f deployment/docker/Dockerfile --target api --build-arg RG_TAG=review -t rescuegrid-api:review .
docker build -f deployment/docker/Dockerfile --target web --build-arg RG_TAG=review -t rescuegrid-web:review .
```

The [base file](../../deployment/docker/docker-compose.prod.yml) and [EC2 overlay](../../deployment/docker/docker-compose.ec2.yml) resolve mounts relative to their directory. Both targets use the repository root as their build context. The proxy reads the template from `deployment/nginx`. TLS, routing and file secrets stay under the root `.local`. Keep the base file first and let Compose use its directory for path resolution.

Validate without starting containers in a separate PowerShell session.

```powershell
$env:RG_TAG='review'
$env:RG_HOST='127.0.0.1'
docker compose -f deployment/docker/docker-compose.prod.yml -f deployment/docker/docker-compose.ec2.yml config --quiet
```

## Development services

Run Compose from the repository root. The development project is named `rescuegrid`. The production files use `rescuegrid-production`. Keep those identities when reconnecting existing volumes. A different project name creates a different namespace.

Development publishes PostgreSQL on loopback port 5432 and Redis on 6379. The roads profile maps 5050 to OSRM port 5000. Start with `npm.cmd run infra:up` and check `docker compose --env-file .env -f deployment/docker/docker-compose.yml --profile roads ps`. Stop the application with `npm.cmd run stop` and pause its dependencies with `docker compose --env-file .env -f deployment/docker/docker-compose.yml --profile roads stop`.

See [local operations](../deployment.md) and the [private rehearsal](release.md) for storage, certificates and recovery.
