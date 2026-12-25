# 10 · Proposed CI/CD

Current baseline has builds, integration tests, TLS harnesses, local release history and backup verification. No tracked Actions pipeline, ECR release definition, SSM deployment document or GitHub identity setup. Current scripts/deploy.js builds on host and assumes local image names. compose.production.yaml uses pull_policy never. Merely pushing tags cannot update this stack.

```mermaid
flowchart LR
  PR[Pull request] --> CI[Lint tests and builds]
  CI --> Gate[Protected main and approval]
  Gate --> OIDC[GitHub OIDC]
  OIDC --> Build[Publisher role]
  Build --> ECR[API and web SHA digests]
  OIDC --> Deploy[Restricted deployment role]
  Deploy --> SSM[Fixed SSM document]
  SSM --> Host[Verify backup migrate replace]
  ECR --> Host
  Host --> Test[HTTPS role and socket probes]
  Test -->|compatible failure| Rollback[Last verified image pair]
```

1. Proposed .github/workflows/ci.yml runs unprivileged on PR and main, contents read only. Pin actions by full commit. Use Node 24, npm ci, lint, independent PostGIS/Redis with random ephemeral secrets, approved verified city graph and OSRM, and Python venv matching forecast.txt. Run TEST_ROADS and TEST_FORECAST enabled. Fail on unexpected skips. Run npm run check and separate HTTPS tests with per-run certificate pinning. Browser automation currently relies on local Edge availability. Validate on a matching runner or parameterize a supported browser before Linux CI.
2. Build both Dockerfile targets on linux/amd64 using the same SHA. Run isolated production composition, provision twice, test health, no-store, permissions, WSS plus polling, full mission and backup restore. Parameterize tests/deployment.js to accept only isolated allowlisted targets. Do not run its mutating fixture suite against the published database. Scan layers and lockfiles, generate SBOM and provenance. Discard private test config. Never pass untrusted PR code privileged credentials.
3. Proposed release.yml deploys reviewed main SHA through a protected GitHub environment with required approval and single deployment concurrency. Authenticate via OIDC **before** registry push. Grant contents read and id-token write only to trusted jobs. Restrict AWS trust to sts.amazonaws.com audience and exact repo:Mr-M-Faisal/RescueGrid:environment:production subject, protect branch at the environment. Do not accept arbitrary forks or long-lived keys. [GitHub OIDC guidance](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws).
4. Publisher needs ECR authorization plus layer availability, upload, completion and image publication only to two private repositories, rescuegrid-api and rescuegrid-web. Use immutable SHA tags, capture exact digests, retain deployed and previous releases. Store region, repository URIs, role ARNs, environment, deployment document name and target selector as protected non-secret GitHub configuration. Do not send host secret values to Actions.
5. Deployment role may invoke only the reviewed SSM document on tagged RescueGrid demo instance, inspect command status and no generic arbitrary shell. Instance role needs SSM agent connectivity, ECR token and read layers, scoped backup writes, log delivery and minimal secret read if used. Keep restore privileges separate. SSM document accepts validated release manifest identifiers only. No inbound SSH.
6. Proposed scripts/release-ec2.js validates graph and digests, disk and TLS, locks deployments, pulls both image digests and uses compose.ec2.yaml for api, migrate and web. Alternatively retag verified images locally for an explicit no-build release mode. Keep migration and app digest identical. Stage compatible proxy and configuration files separately. Verify backup, quiesce writes as required, migrate once, then update with readiness deadlines.
7. Verify correct release, HTTPS origin, UI, readiness, negative auth, test-account read, authenticated socket and synthetic route. Watch 5xx and errors before marking success. Never log login bodies or SSM secrets. Revert image pair only with proven schema compatibility. Otherwise freeze writes and follow 15. Record release, backup, graph and migration versions off host.

Acceptance requires an isolated failed health check and previous-version recovery rehearsal. No workflow or live trust relationship was created.
