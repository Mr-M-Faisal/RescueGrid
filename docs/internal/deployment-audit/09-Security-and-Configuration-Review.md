# 09 · Security and repository review

Scope is defensive source review, normal authorized requests and disposable tests. No external penetration testing, secret disclosure or changes to trust stores.

|Boundary|Observed controls|Before broader access|
|---|---|---|
|Ingress|One TLS proxy, hostname rejection, canonical HTTPS Origin, single trusted hop, no-store API, minimal logs and 16/8 KiB limits|Test actual remote IP, renewal, redirect policy and public certificate. Prevent direct API access. Missing Origin allowed for non-browser clients, authentication still required.|
|Login|Salted scrypt, 24-byte random bearer tokens, hashed Redis key, DB access check, session generation, configurable expiry, logout and socket disconnect|Keep signup off by default. Rotate bootstrap, unique accounts, narrow presenter permissions. Consider MFA for admin before real users.|
|Browser|sessionStorage, no ambient auth cookies, explicit bearer, API response caching disabled|Script injection can read tokens. Stage stricter script/connect policies with framework hydration, WebGL workers and map tests. Cookie migration would require Secure, HttpOnly, SameSite and CSRF review.|
|Abuse|Hosted login 10/min/IP, registration 15, guest report controls, schema validation|Test classroom NAT burst. Avoid raising limits globally. Throttle jobs and exports by user and deployment.|
|Database|Restricted API grants, locked updates, unique keys and parameterized operations|Owner only during controlled maintenance. No production data in demo, analytics fixtures or logs. Encrypt volumes and backup destinations.|
|Host|No public DB/cache ports in production definition|SSM-only admin, minimum IAM, no developer AWS keys, restricted instance metadata, tested recovery credentials, patch and scan images. Docker group is privileged.|
|Supply chain|npm lock, deny-by-default context, pinned infrastructure images|Refresh dated OSRM only with graph compatibility rehearsal. Scan OS, Python, npm and workflow dependencies separately. Pin base digests and action commits.|

## Authorization and confidential data

Citizen receives own reports and status. Guest uses a private tracking capability. Protect receipts like credentials. Driver is restricted to assigned unit and duty changes. Paramedic manages assigned cases and referrals. Dispatcher reviews operational incidents, units and overrides. Hospital accounts act within their assigned facility and see scoped referrals. Admin controls accounts, research and settings. tests/dispatch.test.js covers cross-role denial, concurrent reservation, scope and suspension. Different organizations in one operational dispatch system are not automatically separate tenants. Test cross-organization policy explicitly before independent agencies share an installation.

No offline submission guarantee. apps/web/public/sw.js caches only offline.html and two icons under rg-public-4, navigation network first, no query caching or API fallback. Activation targets old application caches. header.jsx registers and handles available updates. Logout clears active token and revokes the session when connected. Offline local sign-out cannot promise immediate server revocation. Inspect browser storage after logout on shared phones, especially guest keys. No OS notification permission, push delivery or Wake Lock implementation identified. Inbox is in-app. Manifest is generated with id, scope and start /, standalone, English metadata, sign-in/report shortcuts, theme #007968, background #f8faf9 and standard 192/512 PNG. Maskable icon absent. Verify real install, updates and permissions on Android and iOS. [Geolocation constraints](https://developer.mozilla.org/en-US/docs/Web/API/Geolocation_API) and [PWA installation](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable).

Optional raster requests disclose map area and IP to the tile host. Attribution is present. next.config.mjs:10 sets no-referrer, conflicting with the [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/) when requests suppress Referer. Keep optional tiles disabled for public deployment until reviewed. Prefer a compliant provider or origin-only referrer with verified requests, no bulk caching, visible attribution, no patient details. Preserve [OSM licensing and credit](https://www.openstreetmap.org/copyright) for the graph and exports. No public tile load test performed.

## GitHub gate

Initial main at 3472ffa, 145 tracked files, Git pack approximately 555 KiB. One root lock and example env, documented setup. No tracked private-key/AWS access-key/GitHub classic-token pattern match in targeted scan. No tracked .local, model, road graph, dependencies, data dumps or active Actions workflow found. npm audit --omit=dev reported zero advisories. This is neither a full-history secret scan nor a container CVE assessment.

- [ ] Exclude .env*, .local/production, .local/tls, .local/backups, .local/models, .local/routing, .aws, logs, attachments, volumes, .venv, node_modules, .next and generated exports. Keep only sanitized .env.example and intentional migrations.
- [ ] Review git status, staged paths and diff including screenshots and large blobs. Check ignored state and run a redacting scanner across all branches and tags in a trusted environment.
- [ ] Enable protected main, required tests, dependency updates and secret scanning where available. Revoke any exposed credential before addressing history with separate approval.
- [ ] Review scripts/aws-package.js manifest. An OSRM .tls data sidecar is different from private key material. Verify content provenance and hashes. No private config in artifacts.

No push, workflow activation or remote repository settings change occurred.
