# AWS Lightsail presentation

This configuration prepares a single Ubuntu 24.04 x86-64 host running the Milestone 17 Docker stack. Use only fictional data. No AWS access keys, IAM role, application records or local TLS keys are needed in the package. Creating the stack is a **separate billable action** requiring approval. Confirm the [regional price](https://aws.amazon.com/lightsail/pricing/), available credits, budget alerts and a retirement date first. A registered hostname under your control is required for this certificate flow. The template creates no hosted zone or domain registration.

```mermaid
flowchart LR
    DNS[DNS A record] --> IP[Lightsail static IPv4]
    IP -->|443 initially presenter only| Nginx
    IP -->|80 during validation| Certbot
    IP -->|22 presenter only| SSH
    Nginx --> Next
    Nginx -->|API and WSS| Express
    Express --> PostGIS
    Express --> Redis
    Express --> OSRM
    Express --> Forecast
```

## 1. Prepare offline

From the Windows repository root, with the existing contracted graph or after `npm.cmd run routing:setup`, run `node deployment/scripts/aws-package.js`. The private archive and SHA-256 sidecar are under `.local/aws`. It packages selected source files and the contracted graph only. Review the archive before transferring it. Never upload the workspace, .env, a private SSH key or a development database. Run `cfn-lint -t deployment/aws/lightsail.json -r ap-south-1` if available.

## 2. Review a stack before creating it

Use a region with Lightsail and a suitable network path for the presentation. Mumbai (ap-south-1) is the validation target. In AWS CloudShell, upload only [preflight.mjs](../../deployment/aws/preflight.mjs) and [lightsail.json](../../deployment/aws/lightsail.json) into the same directory. Choose an existing Lightsail SSH key in that region. Replace the sample key name and documentation IP below with the key name and your workstation's public IPv4 followed by /32. Do not use the CloudShell IP. Never upload the private key.

```sh
node preflight.mjs ap-south-1 demo-key 203.0.113.8/32 medium_3_0
```

This command checks authentication, AWS template validation, the Lightsail key, the active Ubuntu blueprint and the selected Linux plan using read-only calls. It prints the regional list price, memory and disk size. It cannot guarantee available capacity, permissions to create resources or credit coverage. If a lookup fails, check the AWS region and account. Inspect the regional catalog with the following commands.

```sh
aws lightsail get-blueprints --region ap-south-1 --query "blueprints[?blueprintId=='ubuntu_24_04'].[blueprintId,isActive]"
aws lightsail get-bundles --region ap-south-1 --query "bundles[?bundleId=='medium_3_0' || bundleId=='large_3_0'].[bundleId,ramSizeInGb,price,isActive]"
```

Choose an active public IPv4 Linux bundle. The smaller default targets 4 GB RAM. Allow additional build capacity if needed. Create or select a regional Lightsail key pair. Protect its private key outside the project.

In CloudFormation, choose **Create stack → With new resources → Upload a template file**. Select [lightsail.json](../../deployment/aws/lightsail.json). Use a short stack name such as `rescuegrid-demo`, the presenter’s public IPv4 with /32 as OperatorCidr, and the Lightsail key name as SshKeyName. Keep Audience set to Operator. Stop at review until authorized. Confirm that the resource list contains exactly one instance and one static IP. Do not change the bundle, key or blueprint on a populated host without checking replacement risks.

## 3. Connect and prepare HTTPS

After approved creation, copy DnsARecord from Outputs. Verify the Lightsail firewall, including IPv6. Only the presenter’s /32 should reach SSH and HTTPS. TCP 80 is open for [Certbot standalone validation](https://certbot.eff.org/instructions?ws=other&os=snap) only. The application never listens there. Keep all other inbound ports closed. If the presenter changes networks, update OperatorCidr first.

Point an unproxied DNS A record such as `demo.example.org` to that IPv4. Remove conflicting address records only with authorization. Do not add an AAAA record. Wait until public DNS resolves correctly. In Windows PowerShell, substitute your actual values. Verify the SSH host fingerprint through a trusted channel before accepting it.

```powershell
$ip = "192.0.2.10"
$key = "D:\Keys\lightsail.pem"
$archive = Get-ChildItem .local/aws/*.tar.gz | Sort-Object LastWriteTime -Descending | Select-Object -First 1
Resolve-DnsName demo.example.org -Type A
scp -i $key $archive.FullName "$($archive.FullName).sha256" "ubuntu@${ip}:"
ssh -i $key "ubuntu@$ip"
```

On the new server replace the archive name with the exact uploaded filename. These commands assume an empty installation. Extract as the unprivileged ubuntu account. Do not run tar with sudo. The Windows archive relies on the unprivileged extraction mask for Linux file permissions.

```bash
set -eu
umask 077
archive=rescuegrid-REPLACE.tar.gz
sha256sum -c "$archive.sha256"
mkdir rescuegrid
(umask 022; tar -xzf "$archive" -C rescuegrid)
cd rescuegrid
bash deployment/aws/setup.sh demo.example.org 192.0.2.10
```

Replace both sample values. The second argument must match DnsARecord. Setup stops if the hostname resolves to a different address. Before issuance it checks for a single unproxied A record and no AAAA record. The script installs Ubuntu Docker, Compose and Certbot packages and grants ubuntu membership in the Docker group. This group has root-equivalent access. The first run can exit with a request to reconnect. Reconnect by SSH, run `cd ~/rescuegrid` and repeat the setup command. Certbot prompts for the operator email and terms. The renewal hook copies the chain and protected key into a dedicated root-managed directory and checks Nginx before reload. The setup creates fresh credentials once, requires UID 1000 for the Node secret mounts and never reuses the laptop certificate.

## 4. Release behind the firewall

```bash
cd ~/rescuegrid
export PATH="$HOME/.local/bin:$PATH"
node deployment/scripts/deploy.js release aws-01 --local-probe
node deployment/scripts/deploy.js health --local-probe
RG_TAG=aws-01 docker compose -f deployment/docker/docker-compose.prod.yml --env-file .local/production/settings.env config --quiet
sudo certbot renew --dry-run
```

For standalone Compose operations prefix the command with `RG_TAG=aws-01`. The local probe connects to loopback while preserving the hostname, TLS verification and Host header. From the allowed workstation open the actual HTTPS address and verify the correct certificate, login and `/api/health/ready`. Check Socket.IO upgrades in the browser. Verify access is blocked from a second network during staging. Rotate the bootstrap password privately, provision fresh fictional users and rehearse the six-role flow. Keep signup paused when unused. Never run the loopback test harness on the cloud host.

## 5. Presentation and retirement

The release builds API and web images sequentially to reduce simultaneous memory use. Check `free -h`, `df -h /` and `docker stats --no-stream` during rehearsal. Schedule the health command from section 4 with the host's monitoring system and confirm that a failed check reaches the operator. Rehearse backup and restore with `node deployment/scripts/backup.js --production` and transfer a protected copy to approved off-host storage. The automatic upgrade backup and verification clone are local to the same host.

Keep Operator mode for a screen-shared presentation. Opening Audience to Public exposes guest simulation endpoints to anyone. Only after approval, security review, external encrypted backup and abuse-control checks, update **only** Audience through a CloudFormation change set. Reject changes that replace the host. Verify phone access from another network, confirm WSS and repeat the simulation. Return to Operator immediately afterward.

Follow the [backup and rollback procedures](./release.md#recovery). On this host append `--local-probe` to release, health and rollback commands. Preserve the private settings, TLS symlink, road graph and Docker volume during upgrades. Monitor disk space, certificates and readiness externally. The single host has no automatic failover.

**DeletionPolicy and UpdateReplacePolicy retain both resources.** Deleting a stack does not retire the host or stop billing. After explicit retirement approval, verify an off-host restore, retire DNS, remove the instance and release the static IP through Lightsail. Review remaining snapshots, disks and charges. See [AWS static IP guidance](https://docs.aws.amazon.com/lightsail/latest/userguide/understanding-static-ip-addresses-in-amazon-lightsail.html).
