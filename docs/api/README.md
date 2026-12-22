# Local interface

Base http://127.0.0.1:4000. Use JSON and send Authorization with Bearer and the sign-in token. Tokens live in sessionStorage per tab. Only the web origin http://127.0.0.1:3000 receives browser access.

| Method and path | Request and response |
|---|---|
| GET /health | Process identity and simulation flag |
| GET /health/ready | Database name, PostGIS version and Redis PONG |
| POST /login | email and password return id, role and opaque token |
| POST /logout | Invalidate this token and disconnect its sockets, 204 |
| GET /dashboard/:role | Authorized incidents and role-scoped fleet including duty and availability |
| POST /guest/reports | Public report payload plus a random 32-byte key encoded as 64 lowercase hex digits. Repeat both key and UUID on retry. Limit 20 attempts per IP per minute. |
| POST /guest/track | Public JSON body containing key. Returns id and status only for 24 hours. The browser reads the URL fragment locally and polls every three seconds. |
| POST /shift/start or /shift/move | Driver sends a simulated point as [longitude, latitude]. Changes trigger fleet refresh. |
| POST /shift/end | Driver sends an empty object. Busy units receive 409. |
| POST /incidents/:id/verify | Dispatcher confirms a reported case with an empty object. Only verified cases can be assigned. |
| POST /reports | Citizen sends requestId UUID, category, landmark, point and integer casualties 1–99. Reuse the UUID for retries. Returns id and status. |
| POST /incidents/:id/assign | Dispatcher supplies vehicle code, e.g. RG-01 |
| POST /incidents/:id/acknowledge | Assigned driver sends empty object |

See packages/contracts for accepted values. Errors include 400 invalid body, 401 expired login, 403 denied role, 409 conflict, 429 sign-in threshold and 503 service failure. Socket.IO uses auth.token on the same API port. A refresh signal after commit prompts a new authorized dashboard read. Reconnect fetches a full snapshot. Durable push retries and incremental replay remain planned.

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

POST /shift/move accepts a simulated point, or point plus sampledAt (Unix milliseconds), accuracy (metres) and shift ID for a GPS update. The server rejects samples outside the active shift, older than 30 seconds, in the future or out of order. The current point is overwritten. Assignment always checks freshness in the database. Staff refresh on socket signals and every five seconds. Audit and incident history exclude driver coordinates. Citizen timelines omit staff notes and guest links expose status only.

## Allocation

- POST /registry is admin-only. Supply kind unit with code RG- plus 2 to 5 digits, skills and equipment arrays, or kind hospital with name and base landmark. The response lists generated demo addresses. See packages/contracts for allowed values.
- POST /incidents/:id/verify accepts needs, an array of capability names. GET /plans/:id is dispatcher-only and returns ordered units with exclusions, capabilities, nearby backup indicator and optional trip in seconds, metres and longitude-latitude coordinates.
- POST /incidents/:id/assign takes vehicle and optional reason (4 to 160 characters when overriding). A conflict requires review. No automatic assignment occurs.
- GET /plans/:id?resource=icu lists destinations for dispatchers or the assigned paramedic. Other values are beds and ventilators. Referral creation checks capacity again.
- Active dashboard and guest tracking responses include eta in seconds or null where unavailable. Citizen and guest responses omit route geometry. The admin dashboard includes registry entries.

## Milestone 5 endpoints

- Dispatcher dashboard reviews contain witness and original IDs, category, separation in metres and seconds, landmarks, counts and decision. POST /reviews takes integer witness and original plus decision merge, separate or undo. Only a newer, unverified, unlinked report without dependents can merge into an open original of the same category within 150 metres and 600 seconds. Both rows lock in ID order. Stale pairs return 409.
- POST /incidents/:id/verify accepts optional integer casualties from 1 to 99, defaulting to the report estimate. Each mission ID uses the existing assignment and mission endpoints. Staff see root, slot, requested, outstanding, active and finished. Citizen and guest references retain their own IDs and follow aggregate status.
- Dispatcher and admin may GET /exercises for the newest 50 summaries or GET /exercises/:id for a snapshot. POST /exercises takes seed (0 to 2147483647), count (2 to 500), fleet (2 to 4), disruption (none, outage, delay or closure), zero-based start and length in calls (1 to 500). Optional source reuses a saved matrix and calls with matching seed, count and fleet. New scenarios require Python and local OSRM. A missing route yields 503. Snapshots never create incidents or assignments.

## M07 demand forecasts

- POST /demand is admin-only. Send requestId (UUID) and seed (integer 0 through 2147483647). Extra fields are rejected. Repeating the same request returns the saved run. A changed seed on retry or a competing job returns 409. Missing dependencies, timeout or invalid worker output return 503 without a saved run.
- Admins and dispatchers can GET /demand for the latest 50 summaries or GET /demand/:id for a saved run. The response includes id, seed, created_at and snapshot. History and forecasts never enter the dashboard payload.
- snapshot.periods contains four PKT instants marking training, validation, test and history end. Each zone has counts, point, name, winner, validation, test and estimates. Both average and boost estimates use index 0 for the first test hour and 168 for the forecast following the last observed hour.
- The forecast socket event carries a committed run ID to dispatch and audit rooms. The dashboard refreshes its list while preserving the selected run. A reconnect reloads the list.

## M08 standby and studies

Admin and dispatcher can GET /standby for the registry and 50 most recent study summaries. GET /standby/study/:id retrieves saved inputs and results. Express checks sessions for every request.

| POST endpoint | Caller | JSON body and effect |
|---|---|---|
| /standby/site | Admin | name, lng and lat register a bounded fictional site. id and enabled toggle a site. A pending destination cannot be disabled. |
| /standby/preview | Dispatcher | forecast ID, integer target in minutes from 3 through 12, optional fixed object mapping unit codes to site IDs or null for stay. Returns current and proposed coverage, moves, gaps, joint matches and a review token. |
| /standby/decision | Dispatcher | requestId UUID, original input, token and action approve or reject. A changed plan or infeasible approval returns 409. Identical retries create no additional orders. |
| /relocation | Linked driver | order ID and outcome arrived or declined. Superseded orders return 409. Simulated arrival requires a simulated last position. |
| /standby/study | Admin | forecast ID and requestId UUID. Requires at least four active sites. Saves the comparison and an audit record. |

Joint matches use the existing incident assignment endpoint. Confirmation repeats duty, freshness, capability and availability checks. A coverage-based selection records the forecast reference in the reason. Missing travel matrices return 503. The driver and dispatcher fleet views include standby_id and standby. Socket invalidations follow commit.

## M11 reports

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

## Milestone 9 transport contract

The API accepts the configured loopback web origin or requests without an Origin header. Foreign browser origins receive 403. Authenticated requests require the Bearer scheme and a valid 48-character session token. Authorization still comes from the Redis session. Responses use no-store, nosniff, no-referrer and a restrictive content security policy. Invalid JSON receives a generic 400. No locale parameters, role grants or schema changes are required.

After a successful shift move the driver receives immediate invalidation. Dispatcher invalidations are batched over 80 ms. Refresh represents an instruction to re-read authorized state. Consumers must tolerate duplicate or coalesced events. Shift start and end still notify the audit audience. A failed read does not authorize a write. An ambiguous report submission can be retried in the same form using the original request identifier and guest key.
