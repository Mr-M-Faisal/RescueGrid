# 07 · Capacity evidence and sizing

Local Windows laptop with about 7.88 GiB physical RAM, Docker Linux VM limit 3.766 GiB and 4 logical CPUs. Docker 29.10.2, Compose 5.8.1. Samples below are development hardware observations, not EC2 benchmarks. docker stats working set, cgroup accounting including file cache and Windows working sets are not directly additive.

|Case|Actual observation|Limit of inference|
|---|---|---|
|Idle after initialization|MiB API 67.21, DB 65.59, web 43.68, Redis 4.29, routing 7.58, proxy 4.99, total about 193.3. Respective CPU 0.16, 1.86, 0.01, 0.91, 0.04, 0%|one sample, excludes OS, Docker and most page cache|
|Normal dashboard|Five sequential admin reads, 27,105 response bytes, 1.017 s including instrumentation, API cgroup CPU delta 0.308 s|small DB, probes and docker exec overhead|
|Multiple users|Six-role deployment trial, authorized dashboard observations 22–209 ms. One during-run sample 133.2 MiB API, 44.8 web, 66.9 DB and about 46% combined CPU on Docker scale. Six concurrent reads of one session also returned 200 in 554 ms|sessions and roles exercised, not sustained concurrency|
|Active tracking|50 driver identities, 3 rounds at 5 s, 150 deliveries, p95 774 ms. Windows Node harness plus API sampled peak 240,656,384 bytes. Separate TLS browser render p95 903 ms|one dispatcher, no mobile WAN or 15-minute soak|
|Exercises|100 calls, four vehicles, one request 180 ms, 42,203 bytes, replay stored 6,009 bytes. Five more with delay, 210,406 bytes total, 1.282 s including probes, API CPU delta 0.767 s. Cgroup current 358.3 to 353.6 MB|short CPU burst, no isolated child peak. DB writes one replay plus audit per submission, one audit refresh per run, no per-frame mission writes|
|Compile|Next compile 2.5 min, peak aggregate new Node working set sampled every 2 s 1,385,230,336 bytes (1.29 GiB)|Windows isolated build, not Linux cold peak. Docker builds cached|
|Forecast|Hosted training plus prediction 11.522 s and 59,855 bytes. API cgroup lifetime peak through mission, exercise and training 382,136,320 bytes. Separate Linux sklearn import 1.56 s|combined peak, not Python-only RSS. Local venv one-zone evaluate 98 ms, 50 warm single-row predictions median 1.64 ms, excludes network and fit|
|Storage|Initial DB 21,019,671 bytes and cluster 109.4 MiB. After mission and first exercise DB 21,486,615 bytes. Redis INFO used 1.04 MiB, no maxmemory. Graph 24 files, 10,430,532 bytes|DB delta includes multiple operations. 1,000 similar replays about 6 MB before metadata, indexes, audit and WAL|

Five submissions in sequence do not establish responsiveness under sustained simulation. Until contention tests, limit concurrent runs to one, monitor regular dashboard p95 and pause research when it rises. Exercises A (5/3), B (20/5), C (50/15) and D (100 units) are **blocked by schema**, not measured. No hospital-count input, fleet 2–4. The tracking probe is a separate workload.

## Planning assumptions

Allow 0.7–1.1 GiB OS, Docker and agents, 0.6–1.3 GiB warm containers, 0.5–1 GiB cache and transient work, plus safety margin. Expect roughly 45–75% memory on medium during light to moderate use, occasional higher peaks. CPU planning target below 20% sustained per vCPU with short bursts. Alert on declining credit balance. Reserve 8–12 GB OS, 8–12 GB current and rollback images, 5–10 GB database and temporary restore, 5–10 GB staging, updates and logs. Keep 25% free and grow before a large build. Five rotated services imply about 75 MB configured log files plus overhead. At 1 request/s and 200 bytes per combined entry, about 17 MB/day before health and host logs. Validate with real rates. Avoid local image compilation on small hosts.

The measured graph is a small urban extract. Reserve 0.25 GiB memory and 0.5 GB staging for this graph. For expanded Faisalabad coverage initially allow 1–3 GB disk and 1–2 GiB preprocessing RAM as untested placeholders. Measure independently before enlarging, preprocess off-host and keep previous graph. No new map data downloaded.

|T3 Linux x86_64|vCPUs|GiB|Baseline per vCPU|Compute USD/730 h|Workload, compatibility and decision|
|---|---:|---:|---:|---:|---|
|micro|2|1|10%|8.18|ISA compatible, inadequate memory reserve, reject|
|small|2|2|20%|16.35|conditional minimum, 30 GB, prebuilt and supervised light use only, no parallel training or compilation|
|medium|2|4|20%|32.70|recommended minimum for all features and portfolio, 40 GB, prebuild and monitor|
|large|2|8|30%|65.41|60 GB for host builds or repeated experiments, same vCPU count|
|xlarge|4|16|40%|130.82|future test pilot, 80–100 GB and measured concurrency, still single point of failure|

Ubuntu 24.04 LTS amd64 in Mumbai is the baseline for each. No T3 was tested directly. Choose non-burstable compute if sustained CPU dominates. Graviton is deferred until **all** pinned image manifests, OSRM binary and graph, Python wheels, Node native dependencies and x86-specific bootstrap are built and tested together on arm64. See [AWS T3](https://aws.amazon.com/ec2/instance-types/t3/) and 08 for dated rates.
