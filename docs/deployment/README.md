# Local operations

Start Docker Desktop with Linux containers. Compose maps loopback ports 5432 and 6379 and maintains two named volumes in Docker's managed storage. The Node processes bind 127.0.0.1 on 3000 and 4000. Port 4301 is the local development stop signal. Keep the same .env when reusing a volume. Changing PostgreSQL environment variables does not rotate credentials in existing data. Never remove volumes to troubleshoot a failed login.

Production builds compile the web app only. For later device tests, use a trusted HTTPS origin and proxy API and Socket.IO on it. Replace local demo sessions, restrict database grants, isolate scenarios and remove seed access before considering hosting. Plan GitHub Actions and CloudPulse monitoring later. No cloud resources or live messaging are required.

Optional research work uses a workspace .venv and services/ai/requirements.txt when needed. No model or map downloads are part of setup.

## Local routing

Run npm.cmd run routing:setup with Linux containers and curl.exe. The ignored .local/routing directory holds city.osm, contracted graph files and the ready marker. The roads profile runs osrm/osrm-backend:v5.25.0 with the car profile, two processing threads, read-only graph mount and port 5050 on loopback. Container logging is disabled to keep coordinates out of access logs. The service is for trusted local exercises only.

Road data copyright [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), Open Database License. The fixed west, south, east and north bounds are 73.064, 31.401, 73.137 and 31.446. The setup script reuses this small extract. Larger deployments should obtain a regional provider extract. Do not use the map endpoint for bulk downloads.

The [OSRM route API](https://project-osrm.org/docs/v5.24.0/api/) is queried locally with a 500 m snap limit and 1.5 second timeout. Snapped road distances omit off-road access. Disconnected roads, identical snapped points, stale samples and service failures can yield unavailable estimates. No hosted router fallback is configured. The optional street tile switch remains independent.

## Forecasting environment

Use npm.cmd run forecast:setup from the project root on Windows with 64-bit Python 3.14. The first installation downloads binary packages listed in services/ai/forecast.txt into a local virtual environment. The package cache is under .local/pip. Run .venv\Scripts\python.exe -m pip check to verify dependencies.

Express invokes the isolated worker with a seed and zone count. A single training process runs at a time with a 60-second timeout. This local configuration needs no FastAPI listener, GPU, pretrained model file, OSRM or network access during training. Past snapshots can be viewed while training is unavailable. Keep the environment, package cache and database outside source control.

## Reporting

Use npm.cmd run setup to install the locked PDFKit and ExcelJS versions and apply migration 008. Two ExcelJS dependency overrides pin unzipper and uuid. Recheck npm.cmd audit --omit=dev and Excel round trips when upgrading. Rendering uses server memory. The current installation targets bounded classroom simulations. Large historical workloads, storage retention policies and production access controls need separate evaluation.

## Browser lifecycle

Use the exact loopback origin. For installation, open the header download control and follow the browser prompt or displayed menu instructions. The manifest uses root scope, a stable app id, two public shortcuts and 192/512 icons. The service worker script bypasses HTTP caching. A replacement worker activates after old controlled tabs close. Increment its rg-public version when changing the offline page or icons. Activation retires only earlier numbered RescueGrid public caches. The allowlist contains the bilingual fallback and two icons. No page, API response, report, map tile or private tracking key is written to Cache Storage.

Test with a clean browser profile, visit once online, wait for worker registration, then navigate while offline. Reconnect or use Retry to restore the original URL. Do not use a production database for a demonstration. A desktop browser emulating a narrow screen cannot establish installation, GPS permission or background behavior on a phone.
