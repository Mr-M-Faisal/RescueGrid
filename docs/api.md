# HTTP API and live events

Use the Express address directly in development. The hosted proxy adds the /api prefix. A simple liveness check requires no session.

```http
GET /health HTTP/1.1
Host: 127.0.0.1:4000
```

```json
{"service":"RescueGrid","simulation":true}
```

For a protected request, send the login token as a Bearer credential. Socket.IO uses the same token in its handshake. A missing or revoked session returns 401. Requesting another role's dashboard returns 403. The client should sign in again after session expiry. Keep tokens out of logs and screenshots.

## Runtime behavior

POST /exercises permits one active generation per API process. An overlapping authorized request receives 429 before work starts. Wait for the active job to settle, review history and retry deliberately. A failed generation releases the slot. Dispatchers and administrators retain the existing payload and simulation limits. This is separate from the forecast job lock. Hosted GET /health/ready returns 503 during shutdown. The reverse proxy exposes it as /api/health/ready. The hosted map uses the local grid, with the same road and GPS calculations. No CloudPulse session is sent through the application API.

## Hosted simulation

The proxy publishes only HTTPS. Express accepts the configured origin, checks the current database account on every authenticated request and trusts one forwarding hop behind Nginx. Hosted login allows ten attempts per minute per client IP and uses a generic 401 response. The hosted readiness response is `{"ready":true}` after PostGIS, account access, Redis and routing succeed. Dependency outages return a failure. Responses use no-store. Socket.IO still needs a valid session.

Hosted `POST /api/registry` requires the existing unit or hospital properties and a `passwords` object. Use distinct `driver` and `paramedic` values for a unit or a `hospital` value for a facility. Each must contain at least twelve characters after trimming and at most 128 total. The response only lists addresses. Credentials are excluded from registry audit details. The development-only fallback remains available for local demo seeds.

Use JSON and send Authorization with Bearer and the sign-in token. Tokens live in sessionStorage per tab. Development uses http://127.0.0.1:4000 with the browser origin http://127.0.0.1:3000. In HTTPS mode prefix REST paths with /api on the same origin. Socket.IO uses /socket.io on that origin.

## Handover and release

| Endpoint | Scope and behavior |
|---|---|
| GET /dashboard/:role?sinceEvent=N&after=M | Optional nonnegative cursors. missedEvents includes event and incident IDs after N from the authorized snapshot. Dispatcher, driver and hospital staff receive up to 50 unread alerts after M in recovered, with moreRecovered for overflow. Read alerts to reveal older entries. |
| GET /plans/:id | Dispatcher eligibility fallback without impact=1. samePin identifies matching points. Manual assignment requires a reason and repeats eligibility checks within the transaction. |
| POST /crew/:id/contact | Driver or paramedic supplies the active assignment ID in assignment. One contact alert per crew member and assignment. Returns 204. |
| POST /capacity/:id/request | Dispatcher or paramedic supplies stale inventory revision. Returns 204 for that revision or 409 if changed or fresh. Publishing resolves the request. |
| GET /exercises/rehearsal?seed=42 | Dispatcher or admin. Integer from 0 through 2147483647. Two matched branches with timed positions, route geometry, stale flags, beds, trip progress and separate C/D comparison. Missing roads return 503. |
| POST /shift/:action | Includes receivedAt in epoch milliseconds for timing. |

## Existing interfaces

| Method and path | Request and response |
|---|---|
| GET /health | Process identity and simulation flag |
| GET /health/ready | Database name, PostGIS version and Redis PONG |
| POST /register | Strict alias and password body. Returns id, fictional email and citizen role. |
| POST /login | email and password return id, role, organization, organization_name, area, generation and opaque token. |
| POST /account/password | Send current and next. A successful change returns 204 and invalidates all prior sessions. |
| POST /management/organization | Admin sends name and area (Citywide, West or East). Returns the fleet organization ID. |
| POST /management/staff | Admin sends alias, password, role and organization ID. Hospital staff require a facility organization and dispatchers require the central network. |
| POST /management/access | Admin supplies id, enabled and current generation. Conflicting changes return 409. |
| POST /management/settings | Admin supplies signup, hours (1–24) and revision. A stale revision returns 409. |
| POST /logout | Invalidate this token and disconnect its sockets, 204 |
| GET /dashboard/:role | Authorized incidents and role-scoped fleet including duty and availability |
| POST /guest/reports | Public report payload plus a random 32-byte key encoded as 64 lowercase hex digits. Repeat both key and UUID on retry. Limit 20 attempts per IP per minute. |
| POST /intake/:id/ask | Dispatcher requests one landmark clarification on a reported, unmerged incident. |
| POST /intake/:id/answer | Owning citizen supplies landmark from the shared areas list. |
| POST /guest/answer | Supply id, key and landmark. The key must match the unexpired guest receipt. No reporter session required. |
| POST /intake/:id/correct | Dispatcher supplies landmark and previous (current correction or null). An outdated change receives 409. |
| POST /intake/:id/close | Dispatcher closes a review-only report. No ambulance or referral is created. |
| POST /referrals/:id/review | Dispatcher acknowledges a declined or expired referral by referral ID. Repeating the acknowledgement retains the first reviewer. |
| POST /guest/track | Public JSON body containing key. Returns the original receipt id, public status and optional eta in seconds and etaTarget for 24 hours. The next poll starts three seconds after the last attempt finishes. |
| POST /shift/start or /shift/move | Driver sends a simulated point as [longitude, latitude]. Changes trigger fleet refresh. |
| POST /shift/end | Driver sends an empty object. Busy units receive 409. |
| POST /incidents/:id/verify | Dispatcher confirms a reported case with an empty object. Only verified cases can be assigned. |
| POST /reports | Citizen sends requestId UUID, category, landmark, point and integer casualties 1–99. Reuse the UUID for retries. Returns id and status. |
| POST /incidents/:id/assign | Dispatcher supplies vehicle code, the reviewed token or joint review, a reason when required and the dashboard's replaces value after a release. A stale replacement receives 409. |
| POST /incidents/:id/acknowledge | Assigned driver sends the active assignment ID in assignment. A released assignment cannot be acknowledged. |
| POST /assignments/:id/decline | Assigned driver declines before acknowledgement. |
| POST /assignments/:id/breakdown | Driver reports a breakdown before reaching the scene. |
| POST /assignments/:id/release | Dispatcher releases a pre-scene assignment and reopens the same verified mission. A breakdown ends the shift and clears the current position. |
| POST /notifications/:id/read | Recipient marks one notification read. Repeat returns 204. Foreign or missing IDs return 404. |

Fire, Flood and Industrial accident are review-only. Verification and assignment are blocked. During review a citizen or guest sees `clarification: true` for a pending landmark request. Only the dispatcher receives the proposed landmark, current correction and original coordinates together. The change is explicit. Verification, linking or closure ends the opportunity to answer while the report is outside the open review state. Repeating a saved reply has no further effect.

The dispatcher dashboard includes enabled stations and unreviewed referral failures, including the stage, resource, decision time and optional decline reason. Each hospital and destination recommendation includes `age_seconds` at read time (null before publication) and a `services` array. POST /capacity accepts any unique subset of beds, icu and ventilators. An empty list pauses all services. Omitting the field preserves the list. Requests and acceptance require an enabled service, fresh inventory and a free slot.

### Accounts

Aliases use 3–31 ASCII letters, digits or hyphens and start with a letter. Passwords must have at least 12 characters after trimming and at most 128 total. The server lowercases aliases and generates addresses in separate citizen.test and staff.test domains. Extra signup or management fields are rejected. Registration and password changes share a 15-attempt limit per IP per minute. Signup can be paused without disabling sign-in or guest reporting.

GET /dashboard/:role includes the authorized account. Only admins receive accounts, organizations and settings. Directory records exclude password hashes and tokens. POST /registry for a unit accepts organization, defaulting to the central network. Registering a hospital also creates its organization. Account and settings writes commit their audit records before live invalidation. After a lost response, check the directory or sign in before repeating a change. Unique addresses and organization names prevent duplicate records.

### Recovery

All three recovery actions require a reason of 4–160 trimmed characters. Repeating the same action, assignment and reason by the same actor is idempotent. Driver actions on /missions/:id/:action must include the active assignment ID in assignment. Recovery is available only before the scene event. No transport or handover is silently reversed.

Socket.IO uses auth.token. A refresh after commit or an inbox signal with recipient-specific IDs prompts an authorized snapshot read. Driver and dispatcher dashboards include the newest 50 unread notifications. The server checks every three seconds for positions stale by 30 seconds, unacknowledged assignments after 60 seconds and verified missions waiting 60 seconds. Unread notices are retried every 15 seconds in batches of up to 500. A notification records an event at a point in time. Check the current mission before acting. There is no external push service.

Guest retries keep the original request and secret in memory through a timeout, lost response or 429. Clearing the page discards the pending request. Only the private key fragment is submitted in the tracking request body. A changed fragment immediately clears the previous display. For a linked witness or multi-crew case, the server resolves the root privately and returns the shortest available fresh scene ETA among approaching crews. If no crew is approaching and transport is underway, the estimate targets the hospital. An interrupted crew or unavailable route cannot supply an estimate.

## Hospital and crew operations

The old dispatcher close shortcut is removed. POST /missions/:id/:action advances exactly one stage. Use the current referral ID in the referral field for accept, decline, transport, handover and receive. Invalid role or ownership returns 403. Conflicting state, an outdated revision or unavailable capacity returns 409.

| Role | Action | Additional JSON fields |
|---|---|---|
| Driver | depart, scene, transport, arrive, ready | None |
| Paramedic | refer | hospital ID and resource (beds, icu or ventilators) |
| Paramedic | handover | reference starting with SIM- |
| Paramedic | noTransport | reason (3 to 100 characters) |
| Hospital | accept, decline, receive | reason required for decline |

POST /capacity takes free counts beds, icu and ventilators (0 to 999) and the current integer revision. Publishing replaces free counts. Exclude already held or occupied slots. Acceptance consumes one free resource and increments the revision. Counts need reconfirmation after 15 minutes. Pending referrals and pre-transport holds each expire after ten minutes. The API checks every five seconds, returning expired holds and reopening scene review. Receipt keeps the slot occupied until staff publish a new inventory.

POST /shift/move accepts a simulated point, or point plus sampledAt (Unix milliseconds), accuracy (metres) and shift ID for a GPS update. The server rejects samples outside the active shift, older than 30 seconds, in the future or out of order. The current point is overwritten. Assignment always checks freshness in the database. Staff refresh on socket signals and every five seconds. Audit and incident history exclude driver coordinates. Citizen timelines omit staff notes and guest links expose only public progress, estimates and an optional clarification flag.

## Allocation

- POST /registry is admin-only. Supply kind unit with code RG- plus 2 to 5 digits, skills and equipment arrays, or kind hospital with name and base landmark. The response lists generated demo addresses. See shared/contracts for allowed values.
- POST /incidents/:id/verify accepts needs, an array of capability names. GET /plans/:id is dispatcher-only and returns ordered units with exclusions, capabilities, service area and optional trip in seconds, metres and longitude-latitude coordinates.
- GET /plans/:id?impact=1 returns rows, best, forecast, impact, unavailable, expires (Unix milliseconds), token and elapsed (milliseconds). Impact includes ten baseline rows, choices keyed by unit code and the balanced suggestion. Each choice includes after, lost, gaps, risk, extra and score. Missing forecasts leave risk and score null. The road matrix is optional for individual dispatch.
- POST /incidents/:id/assign accepts vehicle and the token for a single review. An alternative or a missing route requires a trimmed reason of 4–160 characters. Legacy manual callers without a token must always give a reason. Joint confirmation sends joint containing the original input and token from /standby/preview plus the reason alongside joint. Never combine both review modes. A stale review or unconfirmed pair returns 409. Manual reasons cannot bypass availability, capability or area restrictions.
- Only the dispatcher receives dispatch_review on an active assignment. It includes the review source, selected vehicle, calculation time, forecast reference, coverage-aware suggestion and selected impact where available. Joint confirmations retain the batch forecast, target, lost demand, uncovered zones and waiting count separately.
- GET /plans/:id?resource=icu lists destinations for dispatchers or the assigned paramedic. Other values are beds and ventilators. Referral creation checks capacity again.
- Active dashboard and guest tracking responses include eta in seconds or null where unavailable. Citizen and guest responses omit route geometry. The admin dashboard includes registry entries.

## Multi-crew endpoints

- Dispatcher dashboard reviews contain witness and original IDs, category, separation in metres and seconds, landmarks, counts and decision. POST /reviews takes integer witness and original plus decision merge, separate or undo. Only a newer, unverified, unlinked report without dependents can merge into an open original of the same category within 150 metres and 600 seconds. Both rows lock in ID order. Stale pairs return 409.
- POST /incidents/:id/verify accepts optional integer casualties from 1 to 99, defaulting to the report estimate. Each mission ID uses the existing assignment and mission endpoints. Staff see root, slot, requested, outstanding, active and finished. Citizen and guest references retain their own IDs and follow aggregate status.
- Dispatcher and admin may GET /exercises for the newest 50 summaries or GET /exercises/:id for a snapshot. POST /exercises takes seed (0 to 2147483647), count (2 to 500), fleet (2 to 4), disruption (none, outage, delay or closure), zero-based start and length in calls (1 to 500). Optional source reuses a saved matrix and calls with matching seed, count and fleet. New scenarios require Python and local OSRM. A missing route yields 503. Snapshots never create incidents or assignments.

## Demand forecasts

- POST /demand is admin-only. Send requestId (UUID) and seed (integer 0 through 2147483647). Extra fields are rejected. Repeating the same request returns the saved run. A changed seed on retry or a competing job returns 409. Missing dependencies, timeout or invalid worker output return 503 without a saved run.
- Admins and dispatchers can GET /demand for the latest 50 summaries or GET /demand/:id for a saved run. The response includes id, seed, created_at and snapshot. History and forecasts never enter the dashboard payload.
- snapshot.periods contains four PKT instants marking training, validation, test and history end. Each zone has counts, point, name, winner, validation, test and estimates. Both average and boost estimates use index 0 for the first test hour and 168 for the forecast following the last observed hour.
- The forecast socket event carries a committed run ID to dispatch and audit rooms. The dashboard refreshes its list while preserving the selected run. A reconnect reloads the list.

## Standby and studies

Admin and dispatcher can GET /standby for the registry and 50 most recent study summaries. GET /standby/study/:id retrieves saved inputs and results. Express checks sessions for every request.

| POST endpoint | Caller | JSON body and effect |
|---|---|---|
| /standby/site | Admin | name, lng and lat register a bounded fictional site. id and enabled toggle a site. A pending destination cannot be disabled. |
| /standby/preview | Dispatcher | forecast ID, integer target in minutes from 3 through 12, optional fixed object mapping unit codes to site IDs or null for stay. Returns current and proposed coverage, moves, gaps, joint matches and a review token. |
| /standby/decision | Dispatcher | requestId UUID, original input, token and action approve or reject. A changed plan or infeasible approval returns 409. Identical retries create no additional orders. |
| /relocation | Linked driver | order ID and outcome arrived or declined. Superseded orders return 409. Simulated arrival requires a simulated last position. |
| /standby/study | Admin | forecast ID and requestId UUID. Requires at least four active sites. Saves the comparison and an audit record. |

Joint previews include excluded entries with slot ID and reason, waiting including deferred requests, expires, and dispatchOnly. The live limits are eight eligible units for joint dispatch, four for standby moves, and twelve verified mission slots in ascending ID order. Joint matches use the existing incident assignment endpoint. Confirmation repeats duty, freshness, capability and availability checks. A coverage-based selection records the forecast reference in the reason. Missing travel matrices return 503. The driver and dispatcher fleet views include standby_id and standby. Socket invalidations follow commit.

## Reports

Admin and dispatcher sessions can generate snapshots. Each user can read and export only their own reports.

| Method and path | Behavior |
|---|---|
| GET /analytics | Latest 100 owned summaries, zone names and up to 100 available study choices |
| POST /analytics | JSON with a UUID requestId and a filters object. Returns id, created_at, filters and snapshot. |
| GET /analytics/:id | Reopen the same tables by ID |
| GET /analytics/:id?format=pdf | Download the saved report as a PDF attachment |
| GET /analytics/:id?format=xlsx | Download the saved report as an Excel workbook |

Optional filters include from and to as YYYY-MM-DD from 2000 onward, zone as a simulation site name, category, status and study as a positive integer ID. Dates are inclusive in PKT. The filter schema rejects unknown fields, reversed dates and unsupported values. Matching retries return the same snapshot. Reusing the UUID with different filters returns 409. An unknown or inaccessible report returns 404.

Each snapshot contains named tables with columns and rows. Null denotes unavailable measurements. Forecast errors appear when a forecast exists. Selecting a study uses its linked forecast and adds scenario metrics, zone coverage and paired seed rows. Report generation and exports write audit events. Responses use no-store and require a bearer session.

## Transport contract

The API accepts the configured loopback web origin or requests without an Origin header. Foreign browser origins receive 403. Authenticated requests require the Bearer scheme and a valid 48-character session token. Express checks the Redis session against the enabled database account, generation, role and organization on each request and socket connection. Responses use no-store, nosniff, no-referrer and a restrictive content security policy. Invalid JSON receives a generic 400. No locale parameters, role grants or schema changes are required.

After a successful shift move the driver receives immediate invalidation. Dispatcher invalidations are batched over 80 ms. Refresh represents an instruction to re-read authorized state. Consumers must tolerate duplicate or coalesced events. Shift start and end still notify the audit audience. A failed read does not authorize a write. An ambiguous report submission can be retried in the same form using the original request identifier and guest key.
