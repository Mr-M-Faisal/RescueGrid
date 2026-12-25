# RescueGrid | EC2 deployment audit

This audit records the original layout. For current commands use the [EC2 guide](../../deployment/ec2.md).

**24 December 2026 · main at 3472ffa · academic simulation only**

This is the pre-Milestone 19 baseline. See [the current deployment guide](../../deployment/ec2.md) and [project status](../project-status.md) for subsequent remediation and verification.

Start with the verdict, then use the evidence log and issue register together. All proposed files, infrastructure and commands are plans. No deployment or remediation was authorized.

- [01 AWS Deployment Readiness Report](01-AWS-Deployment-Readiness-Report.md) — decision and scorecard
- [02 Current System Architecture](02-Current-System-Architecture.md) — service inventory and functional coverage
- [03 Proposed AWS Architecture](03-Proposed-AWS-Architecture.md) — network, proxy and AWS choices
- [04 Docker Readiness Audit](04-Docker-Readiness-Audit.md) — images, Compose and lifecycle
- [05 Environment Variables](05-Environment-Variables.md) — sanitized configuration contract
- [06 Database Migration and Backup Plan](06-Database-Migration-and-Backup-Plan.md) — PostGIS, data boundaries and backups
- [07 EC2 Resource Requirements](07-EC2-Resource-Requirements.md) — capacity measurements and sizing
- [08 AWS Cost Estimation](08-AWS-Cost-Estimation.md) — Mumbai billing model
- [09 Security and Configuration Review](09-Security-and-Configuration-Review.md) — defensive and repository review
- [10 CICD Implementation Plan](10-CICD-Implementation-Plan.md) — proposed release pipeline
- [11 Deployment Blockers](11-Deployment-Blockers.md) — prioritized findings and acceptance tests
- [12 Pre Deployment Checklist](12-Pre-Deployment-Checklist.md) — operator gates
- [13 Testing and Verification Results](13-Testing-and-Verification-Results.md) — traceable tests, failures and limits
- [14 Deployment Remediation Roadmap](14-Deployment-Remediation-Roadmap.md) — ordered work packages
- [15 Disaster Recovery Plan](15-Disaster-Recovery-Plan.md) — failure response and monitoring

Evidence levels are observed locally, inferred from source, or proposed. A passing local test establishes only that path under the recorded conditions. No AWS account, bill, public certificate, physical phone or external monitor was tested. File references are relative to the repository root at the revision above. Dashes in tables mean inapplicable.
