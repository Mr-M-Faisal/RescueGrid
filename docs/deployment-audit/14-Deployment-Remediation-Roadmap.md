# 14 · Remediation sequence

These are future work packages, not changes made by the audit. See 11 for acceptance tests.

|Phase|Owner and output|Exit gate|
|---|---|---|
|1 · Before console access|Application and operations, 2–4 days. R01–R05. Define EC2 host contract, artifact validation, fictional data walkthrough, tile decision and recovery plan. Include R06 and R07 regression diagnostics.|Clean private Ubuntu rehearsal from release artifacts with only documented external inputs, no developer folder. Repeat role path and restore.|
|2 · Reproducibility|Release engineering, 2–3 days. R11. Prebuild on amd64, collect digests, plan approvals, prepare no-build Compose release, rollback and secret handling.|No AWS connection needed for local image promotion and rollback proof.|
|3 · Resilience|Application and operations, 3–6 days. R08–R10, R12, R13. Test peak activity, bounded history and job limits, reauthentication, alerts, security headers and shutdown.|Sustained tracking, responsive ordinary requests and documented recovery outcomes.|
|4 · Authorized AWS rehearsal only|Owner and operator, 1–2 days plus DNS time. Approve spend, provision SSM, EC2, EBS and backup store. Validate public hostname, mobile devices, SMTP-free inbox, disabled signup and external recovery.|Approve deployment separately after TLS, restore, reboot, notification and cost checks.|
|5 · Optional|Product owner, R14–R15. Assess install polish, scoped analytics and large simulations independently.|No untested feature claims in presentation.|

## Proposed file decisions

- Retain Dockerfile, compose.production.yaml, deploy/default.conf.template, scripts/provision.js, scripts/backup.js and the existing migrations. No mandatory new Dockerfile or Caddyfile.
- Add docs/deployment/ec2.md for operator setup, role rehearsal, monitoring and rollback. Add deploy/aws/ec2-preflight.mjs and deploy/aws/ec2-setup.sh or equivalent reviewed manual steps. Preserve Lightsail support. Extend scripts/aws-package.js with graph integrity and release metadata.
- Add scripts/backup-offsite.js plus deploy/aws/rescuegrid-backup.service and .timer or equivalent controlled scheduler. Add isolated restoration and grant verification to scripts/backup.js. Avoid automatic deletion without approved retention.
- For automation, add compose.ec2.yaml, scripts/release-ec2.js, deploy/aws/release-ssm.yaml, .github/workflows/ci.yml and .github/workflows/release.yml. Parameterize tests/deployment.js safely. Add tests for incompatible graph, old schema, failed readiness and rollback.
- No EC2 CloudFormation file is technically mandatory. A separate reviewed deploy/aws/ec2.yaml can improve repeatability. Do not apply lightsail.json as EC2 infrastructure.

First implementation target is a reproducible, isolated release and recovery test using the same image pair, graph and proxy intended for AWS. Obtain separate approval before any remediation or resource creation.
