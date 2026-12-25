# Private release rehearsal

Run the release scripts from the repository root. They select [production Compose](../../deployment/docker/docker-compose.prod.yml) explicitly. See the [build and mount paths](infrastructure.md) before changing the layout.

RescueGrid is a fictional classroom simulation. No connection to real emergency services exists. The release target is one Docker host and one API replica. A new Compose project named `rescuegrid-production` has a separate PostGIS volume. Never point it at the development volume. The public deployment decision remains with the operator.

## Prepare the host

Use Node 22.13 or newer, Docker Desktop in Linux mode or a Linux Docker Engine with Compose v2+, and the locked npm dependencies (`npm.cmd ci` on a clean checkout). Run commands at repository root. Prepare the simulation road graph with the [routing instructions](../deployment.md). Ensure `.local/routing/city.osrm*` exists. Reserve space for images, the data volume, each backup and each restored clone. Store the workspace and Docker data on encrypted storage. Restrict the deployment directory to the operator. Docker administrators can read Compose secrets.

1. Run `node deployment/scripts/deploy.js init` once. It exclusively creates `.local/production/settings.env` and four independent private files. Existing settings are never overwritten. Back up these files to your organization's approved secret store. Do not paste them in chat, logs, issues or shell arguments.
2. Supply a PEM certificate chain in `.local/tls/server.crt` and matching unencrypted private key in `.local/tls/server.key`. Use a dedicated directory. For rehearsal, use a locally trusted certificate containing IP SAN 127.0.0.1. The command checks the key, identity, validity and at least one day of remaining lifetime. Never commit these files. On Linux, the Node processes run as UID 1000. Grant that identity read access to the mounted files it needs using file ACLs. Keep the host directory private.
3. Leave the defaults for a private rehearsal. Only 127.0.0.1 port 8443 is published. The admin account is `admin@rescuegrid.test`. Its random initial password comes from the bootstrap file. Use the dashboard password change immediately after any disposable rehearsal and before allowing other users. A later migration leaves the changed password intact. Citizen registration starts paused and sessions last two hours. Create a dispatcher in organization 1 and provision a unit and a hospital through the registry. Give each fictional account a unique password privately. Enable signup only when needed. No demo seed command runs.

## Release and verify

Use a new lowercase tag for each release. Freeze writes first. For upgrades, allow active work to finish and keep the previous application images available.

```powershell
node deployment/scripts/deploy.js release rehearsal-1
node deployment/scripts/deploy.js health
docker ps --filter label=com.docker.compose.project=rescuegrid-production
```

The release builds the Next.js image and the Express image with a local Python forecast worker. It starts the internal services, backs up and verifies an existing schema, then runs the single-use migration job. The job applies SQL, grants and first-time provisioning in a transaction. Runtime containers lack owner and bootstrap secrets. The proxy routes the PWA, API and Socket.IO on one HTTPS origin. Release history is appended to `.local/production/history.log` only after the checks pass. A failed health probe exits nonzero and needs operator review. A failed release can leave updated containers running. There is no automatic data downgrade.

Schedule `node deployment/scripts/deploy.js health` on the host using your monitoring system and alert on nonzero exit. It checks the TLS identity, response headers, login page, API, PostGIS, Redis, OSRM matrix and Socket.IO handshake. It does not train a model. Use `node tests/deployment/deployment.js` **only on a disposable default loopback installation before changing the bootstrap password**. It creates synthetic records including a forecast, changes signup temporarily and exercises authenticated WebSockets and a mobile-sized browser. Let the one-minute login limit clear before repeating. A physical device is still needed for installation, lock and GPS checks.

Use `docker logs --tail 50 rescuegrid-production-api-1` and the equivalent proxy command for diagnosis. Logs rotate at 5 MB with three files per service. The proxy logs method, status and time. API requests log route templates, status and method. Router logs are disabled. Never share raw dumps, logs, Compose inspection output or request bodies. Check free space, failed logins, restart counts, database lag, certificate expiry and backup age. A container crash triggers restart. An unhealthy status alone requires investigation. Redis is ephemeral. Restarting it signs users out and resets rate counters.

## Recovery

Run `node deployment/scripts/backup.js --production` during a quiet period before maintenance and on a regular schedule. For the development stack use `node deployment/scripts/backup.js --rehearse` before `npm.cmd run db:migrate`. The latter rehearsal migrates only the newly restored clone. The backup script writes a custom archive with SHA-256 sidecar to `.local/backups`, restores into a unique database in one transaction and compares migration, user, incident, report and assignment counts. It preserves both source and clone. Concurrent writes may cause the comparison to fail. Quiesce writes and repeat. A checksum detects accidental changes. Protect its storage and keep encrypted off-host copies separately. Review retention and obtain explicit authorization before removing old clones or archives.

For a recovery drill, verify the digest against the saved sidecar using `Get-FileHash -Algorithm SHA256`. Restore with `pg_restore --single-transaction --no-owner --no-acl` into a newly created empty database on a separate matching PostGIS host. Use the owner role, rerun provisioning to restore grants and verify counts, account access and the workflow before an authorized cutover. Roles, passwords, TLS files, Redis sessions and road data are outside the dump. Never use a demo dump to initialize the hosted environment.

For a compatible application rollback, check the release history and run `node deployment/scripts/deploy.js rollback rehearsal-1` with the previous verified tag followed by `node deployment/scripts/deploy.js health`. The command uses local images without building, migrating, seeding or reversing data. It uses the current Compose and proxy configuration. Restore compatible configuration separately when required. For incompatible schema changes keep the service isolated and follow the recovery drill. Do not delete volumes.

## Separate domain rollout

Public hosting requires prior permission and an independent operational review. On an authorized host, point a dedicated DNS name to the host, provision a publicly trusted chain for that exact name, and permit inbound TCP 443 only for the application. Keep the internal ports closed. Use a separate private environment for testing. Configure only these settings in the private settings file.

```dotenv
RG_HOST=simulation.example.org
RG_PORT=443
RG_BIND=0.0.0.0
```

Use the release command from a host able to resolve and reach that domain. There is no HTTP listener. Use an external certificate manager with DNS validation and renew before expiry. Replace both PEM files, check `docker exec rescuegrid-production-proxy-1 nginx -t`, then run `docker exec rescuegrid-production-proxy-1 nginx -s reload` and the health check. Validate the certificate and WSS from a separate trusted client. The proxy sets HSTS. Do not share this hostname with plain HTTP services.

For credential rotation schedule downtime, secure a verified backup and stop writes. Change database role passwords with an interactive owner session using psql's password prompt, update matching secret files with new independent 32-byte hexadecimal values and recreate affected containers. Changing the owner file alone cannot rotate an existing PostGIS volume. Rotate the cache file and recreate Redis and the API together. Replacing the bootstrap file does not reset any existing account. Keep secrets outside source control, verify access, then retire old values under the approved retention policy. Review dependency and image updates, abuse controls, independent security testing, recovery objectives, monitoring delivery and physical devices before considering external access.
