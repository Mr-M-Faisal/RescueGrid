# 05 · Sanitized environment contract

Derived from .env.example, compose*.yaml, Dockerfile, apps/api/{db,index,secure}.js, apps/web, services, tests, scripts and deploy/aws. Each grouped name shares the stated classification. B = build, R = runtime, T = test/tool only. Public means safe configuration metadata, not necessarily sent to the browser.

|Name|Owner and purpose|Phase / sensitivity|Development|Hosted source and necessity|
|---|---|---|---|---|
|POSTGRES_DB|pool, schema, namespace|R public|required .env, isolated override for tests|required Compose constant rescuegrid|
|POSTGRES_USER|PG login|R internal|.env required|db owner constant, API selects restricted user in code|
|POSTGRES_PASSWORD|local PG auth|R secret|required .env|omit, file instead|
|POSTGRES_PASSWORD_FILE|PG init path|R internal|absent|required Compose owner mount|
|POSTGRES_INITDB_ARGS|host auth|R public|image defaults|Compose SCRAM for fresh volume|
|REDIS_PASSWORD|local Redis|R secret|required .env|omit, use cache file|
|DEMO_PASSWORD|seed and browser tests|T secret|generated locally|never supply|
|RG_HOST|proxy name, secure rehearsal, release|R public|optional loopback|required settings, bare DNS name|
|RG_BIND, RG_PORT|host publish address and port|R public|loopback 8443 default for production rehearsal|release settings for 443, filter at SG|
|RG_TAG|image tag and OCI label|B/R public|production rehearsal only|required by Compose, supplied by release tool, maintenance fallback in backup|
|RG_SUFFIX|nonstandard HTTPS port with colon|R public|derived for rehearsal|empty on 443, release tool|
|RG_ORIGIN|API and Socket.IO accepted origin|R public|local fallback|required Compose derives HTTPS host plus suffix|
|RG_DEPLOYMENT|database, routing and API hosted mode|R public|absent|API image sets production, mandatory|
|API_PORT|API listener|R public|optional 4000|leave default, proxy and probe fixed|
|NODE_ENV|Node production optimizations|R public|framework defaults|image production, separate from hosted mode|
|NEXT_PUBLIC_HOSTED|hosted interface selection|B public|unset|web builder sets 1, changing runtime alone ineffective|
|NEXT_TELEMETRY_DISABLED|Next telemetry|B/R public|optional|image sets 1|
|NGINX_ENVSUBST_FILTER|limit template expansion|R public|production rehearsal|Compose restricts to RG_HOST|
|OPENBLAS_NUM_THREADS, OMP_NUM_THREADS, MKL_NUM_THREADS|numeric thread caps|R public|demand.py sets 1|same, API image also sets OpenBLAS|
|TEST_ROADS, TEST_FORECAST, TEST_HTTPS, RG_SMOKE|test coverage and shortened modes|T public|test runners only|omit|
|NODE_EXTRA_CA_CERTS|test trust path|T internal|child process only|omit|
|npm_execpath|installer launcher|T internal|npm supplied|no production input|
|RENEWED_LINEAGE|certificate hook|R internal|absent|Certbot provides during renewal|

Inherited process context SYSTEMROOT, WINDIR, PATH, TEMP, TMP, USERPROFILE, LOCALAPPDATA and HOME is allowlisted case-insensitively for the Python child by apps/api/demand.js:53–55. These are internal OS defaults, optional where absent. HOME also locates host tools. Ubuntu os-release ID and VERSION_ID are bootstrap checks. REDISCLI_AUTH is scoped to the Redis health command, sourced from the cache file. DOTENV_CONFIG_PATH and COMPOSE_PROJECT_NAME were audit isolation overrides, not application requirements.

Proposed public settings shape for .local/production/settings.env, documentation only. Generate through the existing initialization utility on the target with an actual owned hostname.

```dotenv
RG_HOST=rescuegrid.example
RG_BIND=0.0.0.0
RG_PORT=443
```

Four independent secrets under .local/production/ are owner, runtime, cache and bootstrap. Generate on target, use protected recovery escrow and encrypted storage. Never paste values into settings, build arguments or repository. Do not regenerate against an initialized cluster. TLS key and certificate stay outside Git.

No separate public API URL, socket URL, JWT, cookie signing key, mapping key, AI URL, SMTP, push, upload, AWS access key or queue configuration is required. HTTPS selects relative /api and current origin. HTTP selects development loopback and will fail on a remote client. db, redis, routing, their ports and certificate paths are intentional fixed contracts. No duplicate required setting or missing secret detected in tested initialization. Local and hosted DB credential mechanisms are mutually exclusive. Never merge development .env into deployment. No general schema for all overrides exists. Reject mismatched origin, port, tag, file permissions and TLS SAN in preflight.
