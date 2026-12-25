# 03 · Proposed single-host topology

```mermaid
flowchart TB
  Client[Phone or desktop] --> DNS[Owned DNS A record]
  DNS --> IP[Elastic IP]
  subgraph VPC[One VPC and public subnet in one AZ]
    IP --> SG[Security group]
    subgraph EC2[Ubuntu 24.04 LTS amd64]
      SG -->|443| N[Nginx]
      SG -->|80 validation| CA[Certbot]
      N -->|root| W[web port 3000]
      N -->|API and Socket.IO| A[api port 4000]
      A --> P[(PostGIS)]
      A --> R[Redis]
      A --> O[OSRM]
      P --> V[(Encrypted gp3)]
      O --> V
      A --> J[Python and JS jobs]
      Agent[SSM agent and telemetry]
    end
  end
  Agent -->|outbound HTTPS| SSM[Systems Manager]
  Agent --> CW[CloudWatch]
  V -. logical backups .-> S3[Private S3]
  ECR[ECR] -. signed releases .-> EC2
```

## Decisions

|Class|Components and reason|
|---|---|
|Required for this design|EC2, official Canonical Ubuntu 24.04 x86_64 AMI, encrypted gp3, one available AZ, VPC DNS, subnet with 0.0.0.0/0 to internet gateway, security group, stable public IPv4 via Elastic IP, owned DNS hostname, Docker Engine and Compose v2, current Nginx plus Certbot. A delegated subdomain suffices.|
|Required operational controls before public launch|Instance profile and SSM Session Manager with registered agent for administration, off-host encrypted backups (S3 recommended), monitoring and billing alerts. Basic CloudWatch metrics plus agent or verified CloudPulse for RAM and disk.|
|Optional now|Route 53 if no DNS provider, ECR when prebuilding, GitHub Actions for automation, extra CloudWatch logs and alarms, SSM Parameter Store or managed secrets for escrow.|
|Later if justified|RDS for managed recovery, ElastiCache and Socket.IO adapter for replicas, ALB plus ACM for multiple targets, ECS for fleet management, CloudFront for cacheable public assets.|
|Unnecessary initially|NAT Gateway, Kubernetes, Fargate, GPU, standalone Python web service, managed queue and paid routing. No public container admin endpoint.|

Start pricing in Mumbai ap-south-1. Compare Singapore, Bahrain and UAE before commitment. Check account region opt-in, T3 availability and capacity by AZ, regional ECR/SSM features, data constraints and pricing. Run DNS, TLS, HTTPS p50/p95 and sustained WSS reconnect tests on Pakistani campus Wi-Fi and two mobile networks at presentation hours. Peering may outweigh distance. No region was latency-tested.

Allow inbound TCP 443 from presenter CIDR during rehearsal, then approved audience, public only by explicit decision. Allow 80 for public HTTP-01 challenge and renewal, or arrange DNS validation and close 80. Existing standalone Certbot does not provide a permanent HTTP redirect. No inbound SSH required when SSM works. Keep 22 closed. Do not publish 3000, 4000, 5000, 5050, 5432, 6379, 8000, 8443 or Docker API. Avoid AAAA until IPv6 is tested. Permit outbound TLS to SSM, registries, monitoring, backup and ACME, plus required DNS, clock and package mirrors. Require IMDSv2, isolate container access to metadata, patch OS and restrict Docker group. Confirm access before closing any alternative management path. [SSM network guidance](https://docs.aws.amazon.com/systems-manager/latest/userguide/setup-create-vpc.html).

## Prefer the tested proxy

deploy/default.conf.template:1–52 already validates host, rewrites /api/, preserves Socket.IO polling and upgrade, replaces X-Forwarded-For, sets HTTPS forwarding, HSTS and permissions, limits request size to 16 KiB, readiness to 2/s with burst 6, and read timeout to 80 s. Express limits JSON to 8 KiB. No upload feature or cookie dependency. Public readiness is /api/health/ready. /api/v1 would send an unexpected /v1 to Express. Keep one trusted hop. Do not cache API or sockets. Compress static content selectively, skip private responses. Mount renewed files, validate Nginx and reload, then test SNI and expiry externally.

Caddy could automate issuance, redirects, renewals and WS upgrades without changing application code. It adds proxy migration, new storage and guardrail testing. The following **inactive illustration** assumes edge network, reachable 80/443, persistent /data and /config and an actual hostname. Do not run both TLS managers. [Automatic HTTPS](https://caddyserver.com/docs/automatic-https) and [reverse proxy](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy).

```caddyfile
rescuegrid.example {
    header {
        Strict-Transport-Security "max-age=31536000"
        X-Frame-Options DENY
        Permissions-Policy "camera=(), microphone=(), geolocation=(self)"
        -Server
    }
    request_body {
        max_size 16KiB
    }
    handle_path /api/* {
        reverse_proxy api:4000 {
            transport http {
                response_header_timeout 80s
            }
        }
    }
    handle /socket.io/* {
        reverse_proxy api:4000
    }
    @health path /health /health/ready
    handle @health {
        reverse_proxy api:4000
    }
    handle {
        encode zstd gzip
        reverse_proxy web:3000
    }
}
```

Caddy defaults handle forwarded headers and WebSockets for a direct public edge. Verify client IP, host and scheme, polling, connection lifetime, redirects, body rejection and minimal log fields. Add equivalent readiness throttling for both aliases or omit aliases before use. Validate syntax against pinned version. No Caddy configuration was activated.
