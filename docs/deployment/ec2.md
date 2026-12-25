# EC2 operator guide

**Upgrading from the earlier directory layout** changes the deployment contract digest even though the SQL is unchanged. Stage the entire reviewed archive, host scripts, SSM document and systemd units together before approving matching images. Preserve private settings and volumes. Recheck the graph and contract on the host. An older image alone cannot roll back across different contracts.

**Local implementation and rehearsal only. No AWS resources were created.** The manual workflow requires explicit authorization, a billable account and an existing domain. Do not use this guide for real medical operations. Use fictional data only.

## Deployment layout

```mermaid
flowchart LR
    Browser -->|HTTPS and WSS| Edge[Nginx]
    Edge --> Web[Next.js]
    Edge --> API[Express and Socket.IO]
    API --> DB[(PostGIS on encrypted EBS)]
    API --> Redis[Ephemeral Redis]
    API --> Routing[OSRM CH]
    API --> Jobs[Python and JS jobs]
    DB -. verified dumps .-> S3[Private S3]
    CI[Manual protected release] -->|OIDC| ECR[Two immutable repositories]
    CI -->|SSM| Host[EC2 host]
    Host -->|Pull digests| ECR
    Host -. aggregates .-> CW[CloudWatch]
    CP[Optional CloudPulse monitors] -. HTTPS .-> Edge
```

One amd64 Ubuntu 24.04 LTS machine runs deployment/docker/docker-compose.prod.yml plus deployment/docker/docker-compose.ec2.yml. Keep the host single-replica. The default t3.medium has two vCPUs and 4 GiB. Choose t3.large for more memory. Start with 40 GB encrypted gp3. See the [dated audit budget](../internal/deployment-audit/08-AWS-Cost-Estimation.md) and confirm current pricing, custom metric and alarm charges, backup growth and account quotas before any paid action. Set spend alerts and a retirement date. This remains a single point of failure.

## Before any cloud action

1. From a reviewed main checkout, install the exact dependencies, run the full [verification checklist](../testing.md) and record the SHA and isolated rehearsal result. Prepare a licensed Faisalabad OSRM v5.25.0 CH graph through the existing routing workflow. Do not commit graph files.
2. Run `node deployment/scripts/aws-package.js`. It creates a private allowlisted archive and SHA-256 sidecar in .local/aws. Record the **graph** and **contract** hashes separately with the release approval. The graph hash covers 24 files, names, sizes and bytes. The contract hash covers release and schema files with normalized line endings. The archive contains no production secrets. Review the actual manifest and transfer it privately. Do not upload the workspace or a developer database.
3. Review [ec2.json](../../deployment/aws/ec2.json), [the SSM document](../../deployment/aws/release-ssm.yaml) and [.github/workflows](../../.github/workflows). These files are inert until separately installed and authorized. Never substitute the Lightsail template. The EC2 stack assumes one deployment per account and region because the registry names and metric namespace are fixed.
4. Test the region from actual Pakistani networks. Mumbai is the sizing baseline. Obtain owner approval before continuing below.

## Authorized host installation only

- Select an existing VPC and public subnet in that VPC with an internet gateway route, DNS and outbound HTTPS. Select a verified Canonical Ubuntu 24.04 LTS amd64 AMI with EBS root /dev/sda1, uid 1000 ubuntu and SSM Agent. The stack requests IMDSv2 with hop limit one. Supply a real presenter IPv4 /32. Review the change set and IAM capabilities. The stack creates an instance role, profile, retained instance and address, versioned private bucket, two retained immutable repositories, security group and alarms. No domain, SSH key, NAT, public database or load balancer.
- Port 443 is presenter-only, port 80 supports standalone HTTP-01 validation. Confirm host firewall, security group and outbound access. No inbound 22. Use a supported SSM Agent with ENV_VAR interpolation (3.3.2746.0 or later) and Session Manager. Confirm management access before relying on this path. Some AMIs require manually enabling the SSM agent.
- Point a single unproxied DNS A record at AddressV4. Remove conflicting AAAA records only with explicit domain-owner approval. Check DNS from an external network. Confirm AWS CLI v2 is installed on the host with instance-profile authentication. No static keys.
- Verify the archive against the trusted sidecar and unpack into a clean /opt/rescuegrid owned by ubuntu with mode 0700. Use an approved operator session as ubuntu. Ensure bash scripts have LF endings. Preserve .local/production, .local/tls, graph and the Docker volume across upgrades.
- The following **future** commands require operator authorization. Replace shell variables with reviewed public deployment metadata. The setup installs packages and systemd units, grants Docker group access, and obtains a real certificate. If group membership changed, reconnect as ubuntu and repeat. Docker group membership is privileged.

```bash
cd /opt/rescuegrid
bash deployment/aws/ec2-setup.sh "$DOMAIN" "$ELASTIC_IP" "$REGION" "$ACCOUNT" "$BUCKET" "$GRAPH_HASH"
"$HOME/.local/bin/node" deployment/aws/ec2-preflight.mjs
"$HOME/.local/bin/node" deployment/scripts/contract.js
```

Check the graph and contract hashes against the operator record. Verify the TLS chain, expiry, renewal dry run and proxy reload after installation. A contract change requires staging matching host files before promotion. Rehearse restore and rollback before changing the contract. Do not overwrite existing settings or generate replacement credentials on a populated database.

## Release controls

CI on pull requests and main runs npm ci, disposable PostGIS and Redis, npm run check, shell and Compose checks and both Linux image builds. This baseline lacks private graph files and the Windows Python environment. Require the full local road, ML, HTTPS and browser tests for the exact commit as approval evidence. CI has no AWS credential step.

1. After separate permission, register deployment/aws/release-ssm.yaml as the Command document RescueGridRelease. Restrict document editing to the operator. The document accepts a full lowercase SHA and promote or rollback. It runs as ubuntu under a nonblocking deployment lock shared by the backup timer.
2. Review the separate [release roles template](../../deployment/aws/release-roles.json). It assumes an existing GitHub OIDC provider in the same account with audience sts.amazonaws.com. Supply the exact stack instance ID only after approval. Create protected publisher and production GitHub environments, main-only branch policies, required reviewers and no self-approval. Bind separate OIDC roles to the exact audience sts.amazonaws.com and exact subjects repo:Mr-M-Faisal/RescueGrid:environment:publisher and repo:Mr-M-Faisal/RescueGrid:environment:production respectively. Follow [GitHub OIDC guidance](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws).
3. Publisher role needs ecr:GetAuthorizationToken on * and ecr:BatchCheckLayerAvailability, InitiateLayerUpload, UploadLayerPart, CompleteLayerUpload and PutImage on the two stack repositories. Deploy role needs ssm:SendCommand only on the reviewed document and exact instance plus ssm:GetCommandInvocation for result polling. Do not grant generic shell document access. Keep AWS credentials out of repository variables.
4. Set GitHub variables RG_REGION, RG_PUBLISH_ROLE, RG_DEPLOY_ROLE and RG_INSTANCE. Leave **RG_ENABLE_RELEASE unset** until a release has been approved. Only after authorization set the repository variable to true and manually dispatch on main. Ordinary pushes never run the release. Use promote with the exact current Git SHA. Require successful checks, ECR scan review, restore evidence and approval before production.
5. Images carry release and host contract labels. The host resolves each tag to its digest, checks labels and records both digests on success. The previous deployment is backed up before migration. First install starts empty. Verify /login, /api/health/ready and Socket.IO polling over TLS. Independently check WSS and the presentation sequence. Repeat publishing a partially uploaded immutable tag only after an operator reviews the registry and chooses a new commit.
6. Manual rollback uses an already verified SHA in releases.jsonl, compatible graph and identical host contract. A failed promotion attempts the prior compatible release and still reports failure. No database downgrade is attempted. If incompatible, freeze writes and follow the [recovery plan](../internal/deployment-audit/15-Disaster-Recovery-Plan.md). Retain the last known-good digests and release metadata off host. Disable RG_ENABLE_RELEASE again after the change window.

## Presentation data

Only the EC2 overlay adds --presentation and mounts the private credential file into the one-shot migration service. A fresh database gets closed signup, two-hour sessions, one admin, one citizen, one dispatcher, one driver and paramedic pair assigned to RG-190, and one hospital manager for Simulation Teaching Hospital. Initial inventory is four beds, two ICU slots and one ventilator. Refresh capacity at presentation time. The unit starts off duty. Repeated provisioning leaves existing users unchanged. A populated Lightsail or older database requires manual registry workflows.

Use the bootstrap file privately for admin@rescuegrid.test and change the password after first access. The protected presentation file maps each remaining role to an independent random password. On a fresh database the demo aliases before @rescuegrid.test are citizen-demo, dispatcher-demo, driver-rg-190, paramedic-rg-190 and hospital-1. Check the registry for the assigned hospital ID. Never display passwords or guest links on a presentation screen. Rotate staff passwords individually, protect the originals as stale secrets, and keep the demo invitation-only. Never use the development seed.

## Backups and monitoring

Use the following only on an approved host with authorized S3 and CloudWatch costs. Run from /opt/rescuegrid as ubuntu. Quiesce writes during consistent backup verification.

```bash
node deployment/scripts/backup-offsite.js upload
node deployment/scripts/backup-offsite.js restore "$BACKUP_ID"
node deployment/scripts/monitor.js
sudo systemctl enable --now rescuegrid-backup.timer rescuegrid-monitor.timer
```

Each upload checks versioning, verifies a custom pg_dump by isolated restore, stores a checksummed encrypted dump and metadata under backups/, checks remote size and updates the freshness marker. The bucket policy blocks insecure transport. The template expires current backup objects after 35 days and noncurrent versions after seven more. Restore copies to a **new** template0 verification database only. It checks SHA-256 before SQL, five control counts and spatial support. It does not replace live data or restore ACLs. Verify role grants, secrets and data on an independent recovery host before any cutover. The single-request upload path is for small demonstration dumps only. Local dumps and verified clones are retained. Review disk and obtain separate cleanup approval before removing old verification artifacts.

The timer runs nightly around 02:00 UTC. Monitor every five minutes. No backup marker produces an unhealthy backup result even if HTTPS works. CloudWatch alarms cover health, freshness, disk, memory and certificate age. Missing data breaches thresholds. Attach an approved notification destination separately and test delivery. ProbeMilliseconds covers all three requests. No incident payloads, coordinates or tokens are sent. Add SSM and external reboot checks before launch.

## CloudPulse

The adapter targets the authenticated /api/v1/monitors contract. Preview only with `node deployment/scripts/cloudpulse.js`. The HTTPS host must be reachable by the authorized monitor. Do not broaden the security group just to silence failures. Confirm allowlisting and endpoint ownership first. After separate approval, supply a temporary mode-0600 .local/production/cloudpulse-session JSON file with origin (bare trusted HTTPS CloudPulse origin) and cookie (short-lived session cookie header). Run `node deployment/scripts/cloudpulse.js --register`. The adapter checks existing URLs, disables email for new monitors and registers GET / and /api/health/ready, expected 200 every 60 seconds with two failures. Revoke the session immediately after use. No CloudPulse agent, Docker socket access or user notifications are enabled by this script. Local contract tests use an in-memory fake only.

## Retirement

Stopping EC2 leaves storage, retained address, snapshots, registry and monitoring charges. Confirm who owns the backup copies and billing alerts. Retention policies protect resources during replacement and stack removal and can prevent deletion of dependencies. Plan deliberate removal with explicit owner authorization only. Never delete the stack as a rollback mechanism.
