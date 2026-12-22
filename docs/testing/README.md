# Verification

With Compose healthy run npm.cmd run check. The integration suite uses a random database name, migrates and seeds twice, starts a private API on an ephemeral port and removes only that temporary test database at teardown. It needs the local PostgreSQL owner's database creation rights. Redis contains expiring sessions. The tests cover six role boundaries, invalid credentials, report validation, a repeated request, competing reservations, live refresh, persistence after API restart, release and token invalidation.

With the app running and RG-01 free, run node tests/browser.js. This uses local Edge headlessly. It saves home, dark, mobile and citizen views under .local/previews, tests offline fallback and leaves one closed fictional incident in the local demonstration history. No production targets.

For later milestones verify two physical devices on HTTPS, install and update, failed submission retry, GPS denial, interruption and stale samples. Test 50 simulated vehicles every five seconds for 15 minutes with p95 delivery under two seconds. Exercise double reservation of the last hospital slot, optimizer failure, event replay and deterministic runs. Record actual hardware and failure counts.
