# 01 · AWS deployment readiness report

**Verdict — REQUIRES MAJOR CHANGES for unattended public operation and the requested automated EC2 design.** A supervised academic demonstration is feasible on one Linux host after targeted preparation. No application rewrite is indicated. The core mission already worked through production Compose over isolated HTTPS. The gaps concern repeatable hosting, recovery and validation. No AWS resources were created.

## Decision

Choose one Ubuntu 24.04 LTS amd64 t3.medium in Mumbai, 2 vCPU, 4 GiB, 40 GB encrypted gp3 and a stable public IPv4, subject to latency and price confirmation. Use prebuilt images. Keep Nginx, PostgreSQL/PostGIS, Redis, small OSRM and embedded research on the same machine. About $44.03/month with the 08 assumptions. Budget additional memory for host builds. A demonstration is not an emergency-service deployment.

The existing deploy/aws/lightsail.json provisions a different product. Do not launch it to obtain EC2. First prove a repeatable private release with graph, secrets, TLS, fictional data and recovery independent of the original workstation. Resolve R01–R04 and conditionally R05 in 11. No confirmed P0. Residual R06 and R07 intermittent test failures deserve diagnosis even though reruns passed.

## Evidence-weighted judgment

Scoring rubric uses equal weights within each stated scope. 0 absent, 1–3 plan or limited building blocks, 4–6 partial operational evidence, 7–8 locally exercised with gaps, 9 independently environment-verified, 10 repeatable target operation including recovery. Scores are engineering judgments, not probabilities. Unavailable external tests are listed in 13 and receive no target-validation credit.

|#|Category|/10|Evidence and limitation|
|---|---|---:|---|
|1|Frontend production|8|Successful optimized build and hosted Next start, large chunk and intermittent marker test|
|2|Backend production|8|Six roles, errors and origin tested, no graceful drain|
|3|Database|8|Provision twice, spatial operations, grants, volume recreation, no off-host proof|
|4|Docker|8|Both Linux targets passed, cached, heavy images|
|5|Compose|8|Dependency and restart checks, no host reboot or limits|
|6|Environment|8|Generated secrets and hosted origin, Linux ownership unverified|
|7|Authentication and authorization|8|Cross-role denial and revocation passed, bearer exposure to scripts|
|8|Socket.IO and GPS|8|Polling, WSS, 150 renders and disconnect, no WAN or physical phone|
|9|PWA and HTTPS|7|Local TLS, manifest, update and offline pass, public install pending|
|10|AI|7|CPU forecast exercised, fictional inputs and in-request training|
|11|Routing|7|Small local graph passed, artifact and coverage constraints|
|12|Simulation|6|Replay and disruption tested, four-unit fixed scope|
|13|Performance|6|Measured samples, no sustained EC2 evidence|
|14|Security|7|Private networks, mounted secrets, basic scans, host controls untested|
|15|GitHub|8|Small tracked tree and lock, no comprehensive history or remote policy check|
|16|CI/CD|2|Useful scripts, no active pipeline, ECR path or SSM release|
|17|Backup and recovery|5|Local restore passed, no remote recovery proof|
|18|Monitoring|3|Health and logs exist, no verified alerts or CloudPulse integration|
|19|Documentation|8|Substantial local and Lightsail instructions, EC2 execution missing|
|20|Overall AWS|6.84|130 / 190 across 1–19. This summary is not counted again.|

|Scope|Criteria|Readiness|
|---|---|---:|
|Minimum operator-led demo|1–9, 11 and 14, core dispatch and security|85/110 = **77.3%**|
|Complete portfolio|1–19 except automation 16, allows manual release|128/180 = **71.1%**|
|Full intended operational architecture|1–19 including automation|130/190 = **68.4%**|

A gate overrides every average. Public DNS, AWS controls, physical mobile behavior, cloud recovery, live cost and region latency remain unverified. Missing optional services earn no penalty just for being absent. The application has no functional dependency on BullMQ, OR-Tools, a separate FastAPI process, RDS, CloudFront or a load balancer.
