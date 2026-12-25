# Local operations

For the EC2 path see [host preparation and release controls](./deployment/ec2.md). The [Lightsail procedure](./deployment/aws.md) remains independent. Never run a presentation or recovery harness against the default project.

Start Docker Desktop with Linux containers. Compose maps loopback ports 5432 and 6379 and maintains two named volumes in Docker's managed storage. The Node processes bind 127.0.0.1 on 3000 and 4000. Port 4301 is the local development stop signal. Keep the same .env when reusing a volume. Changing PostgreSQL environment variables does not rotate credentials in existing data. Never remove volumes to troubleshoot a failed login.

For the isolated Milestone 17 deployment follow the [release runbook](./deployment/release.md). The remaining procedures on this page apply to local development and shared classroom demonstrations.

## Account migration

Stop the existing API before upgrading and run `npm.cmd run db:migrate` with the existing environment. New installations can run setup. Migration 011 adds membership and access controls without resetting passwords. Sign in again after the upgrade. Expired and revoked sessions cannot be reused. Redis removes expired keys automatically.

Use HTTPS for account creation on the private network. Registry and seed accounts initially share a simulation password. A password changed in the dashboard takes precedence over the local environment on subsequent seed runs. Use unique fictional credentials for additional accounts. No external identity provider, verification mail, recovery email or real organization is involved. Keep this classroom demonstration off the public internet.

## Shared HTTPS demonstration

Use a trusted private test network. Only the demonstration process needs a private IPv4 address. PostgreSQL, Redis and OSRM remain on loopback. Do not forward ports to the internet. Stop the development supervisor first to avoid running two API workers against one demonstration database.

1. Complete setup and routing on the laptop. Choose the laptop's private IPv4 address. Obtain a server certificate trusted by both devices with that IP in its subject alternative names. Store the PEM chain in `.local/tls/server.crt` and matching private key in `.local/tls/server.key`. Keep the key on the laptop. The automated loopback identity is unsuitable for LAN access.
2. Run the following commands from the workspace, replacing the example IP with the address on the certificate.

```powershell
npm.cmd run stop
docker compose --env-file .env -f deployment/docker/docker-compose.yml --profile roads up -d --wait
npm.cmd run db:migrate
npm.cmd run build
$env:RG_HOST = "192.168.1.25"
npm.cmd run secure
```

3. Visit `https://192.168.1.25:3443/api/health/ready` and then `https://192.168.1.25:3443/` on both devices using the chosen address. Check PostGIS and Redis readiness and a valid certificate with no browser warning. If LAN access is blocked, check the private network policy with the network owner. Do not disable the firewall or bypass certificate warnings.
4. Confirm live updates and downloads on that origin. Use Ctrl+C in the secure process terminal to stop it. The default without RG_HOST is 127.0.0.1. Missing TLS files, expired certificates, mismatched IPs and unsupported bind addresses prevent startup.

Optional research work uses a workspace .local/venv and ai-engine/requirements.txt when needed. No model or map downloads are part of setup.

## Local routing

Run npm.cmd run routing:setup with Linux containers and curl.exe. The ignored .local/routing directory holds city.osm, contracted graph files and the ready marker. The roads profile runs osrm/osrm-backend:v5.25.0 with the car profile, two processing threads, read-only graph mount and port 5050 on loopback. Container logging is disabled to keep coordinates out of access logs. The service is for trusted local exercises only.

Road data copyright [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), Open Database License. The fixed west, south, east and north bounds are 73.064, 31.401, 73.137 and 31.446. The setup script reuses this small extract. Larger deployments should obtain a regional provider extract. Do not use the map endpoint for bulk downloads.

The [OSRM route API](https://project-osrm.org/docs/v5.24.0/api/) is queried locally with a 500 m snap limit and 1.5 second timeout. Snapped road distances omit off-road access. Disconnected roads, identical snapped points, stale samples and service failures can yield unavailable estimates. No hosted router fallback is configured. The optional street tile switch remains independent.

## Forecasting environment

Use npm.cmd run forecast:setup from the project root on Windows with 64-bit Python 3.14. The first installation downloads binary packages listed in ai-engine/forecast.txt into a local virtual environment. The package cache is under .local/pip. Run .local\venv\Scripts\python.exe -m pip check to verify dependencies.

Express invokes the isolated worker with a seed and zone count. A single training process runs at a time with a 60-second timeout. This local configuration needs no FastAPI listener, GPU, pretrained model file, OSRM or network access during training. Past snapshots can be viewed while training is unavailable. Keep the environment, package cache and database outside source control.

## Reporting

Use npm.cmd run setup to install the locked PDFKit and ExcelJS versions and apply migration 008. Two ExcelJS dependency overrides pin unzipper and uuid. Recheck npm.cmd audit --omit=dev and Excel round trips when upgrading. Rendering uses server memory. The current installation targets bounded classroom simulations. Large historical workloads, storage retention policies and production access controls need separate evaluation.

## Browser lifecycle

Use one consistent origin. For installation, open the header download control and follow the browser prompt or displayed menu instructions. The manifest uses root scope, a stable app id, two public shortcuts and 192/512 icons. The service worker script bypasses HTTP caching. Save pending work before choosing Reload app when an update is waiting. Otherwise the replacement activates after old controlled tabs close. Increment its rg-public version when changing the offline page or icons. Activation retires only earlier numbered RescueGrid public caches. The allowlist contains the bilingual fallback and two icons. No case page, API response, report, map tile or private tracking key is written to Cache Storage.

Test with a clean browser profile, visit once online, wait for worker registration, then navigate while offline. Reconnect or use Retry to restore the original URL. Do not use a production database for a demonstration. A desktop browser emulating a narrow screen cannot establish installation, GPS permission or background behavior on a phone.
