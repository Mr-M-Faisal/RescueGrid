# One application for Faisalabad

The [EC2 single-host diagram](./deployment/ec2.md#deployment-layout) shows the EC2 overlay, manual image promotion, separate monitoring paths and encrypted off-site storage. PostgreSQL remains authoritative. Each API process owns a single exercise slot and one forecasting slot. Keep one API replica with the current in-process socket rooms.

## Request flow

The [server](../backend/src/server.js) starts the HTTP listener, Redis client and Socket.IO server. The [application](../backend/src/app.js) mounts public handlers before the authenticated routes. Both transports use the [session verifier](../backend/src/middleware/session.js), which rechecks the current account against PostgreSQL. The [room handler](../backend/src/sockets/rooms.js) joins authorized audiences and disconnects invalid sessions.

The App Router resolves dashboard paths through one role segment. The frontend uses the shared contract for display choices. Express checks actual permissions and commits transactions before notifying other clients.

## Single-host release

```mermaid
flowchart LR
  Browser -->|HTTPS and WSS| Nginx
  Nginx -->|pages and assets| Next
  Nginx -->|API and Socket.IO| Express
  Express -->|rg_api| PostGIS
  Express --> Redis
  Express --> OSRM
  Express -->|subprocess| Forecast[Python forecast worker]
  Migration[One-shot migration] -->|rg_owner| PostGIS
  PostGIS -->|pg_dump| Archive[Private backup]
  Archive -->|pg_restore| Clone[Verification database]
```

Only the proxy publishes a host port. The browser uses one origin. The worker shares the API image and receives filtered environment variables. A single API replica owns Socket.IO rooms. Multi-host failover and distributed socket delivery are outside this configuration.

## Reliability and rehearsal

```mermaid
sequenceDiagram
  participant Desk as Dispatcher
  participant API as Express
  participant DB as PostGIS
  participant Staff as Hospital
  Desk->>API: Request confirmation for stale revision
  API->>DB: Lock inventory and persist scoped alerts
  API-->>Staff: Refresh after commit
  Staff->>API: Publish free counts
  API->>DB: Increment revision and resolve alerts
  API-->>Desk: Refresh after commit
  Desk->>API: Reconnect with event and inbox cursors
  API->>DB: Read authorized snapshot
  API-->>Desk: Current records and missed IDs
```

Snapshots win if serial IDs commit out of order. Clients replace the visible list to prevent duplicate socket hints from duplicating missions. Cursors stay in memory. Road reads run sequentially for stable inputs. Fleet or inventory changes invalidate superseded results. The rehearsal uses fictional inventory and local routes. Python trains demand models. JavaScript provides the shared policy rules.

## Offline study

```mermaid
flowchart LR
  Input[Pinned fictional fixture] --> Study[Matched trial runner]
  Compare[Pure coverage comparison] --> Study
  Compare --> API[Dispatcher API]
  Study --> Replay[Ordered traces and paired outcomes]
  Labels[Generated incident pairs] --> Scores[Matching scores]
  Labels --> Test[Disposable PostGIS verification]
  Scores --> Report[Offline briefing and tables]
  Replay --> Report
  Study --> Timing[Local batch timings]
  Timing --> Report
```

The shared comparison has no database or network dependency. The API owns record access and confirmations. The study cannot write assignments. Only the test harness checks the generated pairs against a database.

## Account authority

```mermaid
flowchart LR
  Signup[Public signup] --> Citizen[Citizen only]
  Admin[System admin] --> Staff[Staff and resource provisioning]
  Citizen --> Login[Single sign-in]
  Staff --> Login
  Login --> Redis[Expiring session]
  Redis --> Guard{Current account matches}
  Guard -->|No| Deny[Clear dashboard and sign in again]
  Guard -->|Yes| Scope[Role, organization and record access]
  Scope --> Team[Hospital membership or assigned crew]
  Scope --> Fleet[Shift start and dispatch area]
  Change[Password or access change] --> Commit[Increment generation and audit]
  Commit --> Disconnect[Disconnect account sockets]
```

Hospital sockets join their facility room. Paramedics receive inventory refreshes and individual mission updates. Dashboard reads recheck record scope. New dispatch decisions check the corrected scene longitude against the provider area even for manual overrides. The synthetic research fixture continues to use its original citywide assumptions.

## Dispatcher review

```mermaid
flowchart LR
  Report[Original report] --> Desk[Dispatcher review]
  Desk -->|Ask once| Reply[Citizen or private guest reply]
  Reply -->|Suggestion| Desk
  Desk -->|Confirmed correction| Point[Effective location]
  Point --> Routes[Duplicate check, routing and zone analysis]
  Desk -->|Review only| Closed[Closed without dispatch]
  Desk -->|Ambulance category| Verify[Verify and assign]
  Verify --> Crew[Paramedic at scene]
  Crew --> Gate{Service enabled, fresh and free}
  Gate -->|Yes| Request[Referral]
  Gate -->|No| Crew
  Request -->|Decline or expiry| Queue[Dispatcher review queue]
  Request -->|Recheck and reserve| Transport[Accepted]
  Transport -->|Hold expires| Queue
  Queue -->|Coordinate with crew| Crew
```

Express locks the incident for intake changes. The review queue is independent of inbox read state. Marking an entry reviewed records the operator and time without changing the mission or inventory. The dispatcher map uses the enabled standby registry and registered facility coordinates.

## Local evaluation

```mermaid
flowchart LR
  Fixture[Fixed roads, demand and seeds] --> Generator[500 synthetic calls per seed]
  Generator --> Replay[Four policies in four conditions]
  Replay --> Checks[Check counts, finite metrics and paired seeds]
  Checks --> Summary[Markdown and offline HTML]
  Checks --> Evidence[Run, metric and zone CSV files]
```

The evaluation command shares the simulator and contract definitions with the API. It uses a local research fixture and has no connection to sessions, dispatch actions or production data. The HTML uses native radio controls without scripts or external requests. It is a generated research document outside the six-dashboard PWA.

## Browser recovery

```mermaid
flowchart TD
  Tab[One bilingual tab] -->|authorized read| API[Express]
  API -->|snapshot| Ready[Current role view]
  Ready -->|offline or failed refresh| Pause[Keep draft in memory and pause controls]
  Pause -->|online, foreground or retry| API
  API -->|401 or 403| Block[Clear displayed records and offer sign-in]
  Tab -->|navigation without network| Static[Public bilingual fallback]
  Static -->|retry original URL| Tab
  GPS[Committed position samples] -->|80 ms window| Signal[Dispatch invalidation]
  Signal -->|one read plus a pending refresh| API
```

Language and theme are origin preferences. Form values and protocol enums stay unchanged across language switches. Direction follows the document except for maps, coordinates and machine identifiers. Dashboard refreshes use one in-flight read per tab and collapse concurrent invalidations into a trailing read. Hidden tabs skip interval polls. The foreground event restores polling and reads fresh state. Offline events invalidate outstanding dashboard responses and pause GPS. Signing out still clears local access when disconnected. No background queue replays a clinical or dispatch decision.

A fast response to one call can leave the next zone uncovered. The project will compare dispatch and relocation policies while keeping a human dispatcher responsible for every assignment. All records are synthetic.

```mermaid
flowchart LR
  P[Next.js role PWA] -->|REST| A[Express API]
  A -->|Socket.IO invalidation| P
  A --> DB[(PostgreSQL and PostGIS)]
  A --> R[(Redis sessions)]
  S[Python scenario generator] -->|Seeded calls| A
  A -->|Calls and OSRM matrix| E[Independent A and B simulations]
  E -->|Saved replay via API| DB
  A -->|Seed and zone count| W[Local Python forecasting worker]
  W -->|Validated hourly series and scores| A
  A -->|Filtered snapshot| T[Owner-only reports]
  T -->|Frozen tables| X[PDFKit and ExcelJS]
  X -->|Authenticated download via Express| P
  A -->|Approved sites and zone times| K[Exact standby search and joint matching]
  K -->|Preview and gaps| A
  A -->|Confirmed requests| V[Driver dashboard]
  V -->|Decline or simulated arrival| A
  K --> H[Isolated four-policy study]
  H -->|Frozen inputs and paired results| DB
  A -->|local driving time| O[OSRM]
  P -->|optional street tiles| M[MapLibre and OpenStreetMap]
  DB -->|Pending notices| Q[Local delivery worker]
  Q -->|Recipient inbox IDs| P
  A -. sample media .-> B[MinIO or S3]
```

Solid lines are implemented. Development uses two loopback ports. HTTPS mode runs one TLS server on port 3443 with Next.js for the PWA, Express under /api and Socket.IO at /socket.io. It uses the selected private interface or loopback and checks the certificate against that IP. The public hero uses original SVG geometry. Operational maps use a local simulated MapLibre grid with optional attributed OSM street tiles. Route geometry comes from local OSRM. Tailwind, JavaScript shadcn conventions, Lucide and Motion share the same theme variables.

### Permissions

| Route | Read scope | Allowed now | Planned authority |
|---|---|---|---|
| /citizen | Own reports | Register, submit and track | Account recovery |
| /report and /track | One guest link | Submit, status, landmark answer and approximate travel time | Private notifications |
| /dispatcher | Single demo area | Review duplicates and alerts, verify, assign and release each casualty, replay exercises, inspect forecasts, review coverage, confirm moves and export reports | Multiple areas |
| /driver | Own vehicle missions | Shift, foreground GPS, simulation, mission transitions, standby decisions, refusal and breakdown reports | Post-scene assistance |
| /paramedic | Linked ambulance | Referrals, no transport and simulated handover | Multiple crews |
| /hospital | Organization's facility | Publish capacity, decide referrals, confirm receipt | Multiple facilities |
| /admin | Network and directory | Manage accounts, settings and organizations, register units and hospitals, read audit, replay exercises, train demand models, manage sites, run studies and export reports | Delegated administration |

API sessions authorize one role. The URL selects a view only. Hospital membership grants one facility. Crew access still requires the linked unit. Dispatchers supervise the entire demonstration network.

### Current incident lifecycle

```mermaid
stateDiagram-v2
 [*] --> Reported: citizen or guest submits once
 Reported --> Linked: dispatcher confirms duplicate
 Linked --> Reported: undo merge
 Reported --> Verified: dispatcher confirms one mission per casualty
 Verified --> Assigned: dispatcher reserves on-duty free unit
 Assigned --> Held: refusal or breakdown
 Acknowledged --> Held: breakdown
 EnRoute --> Held: breakdown
 Held --> Verified: dispatcher confirms release
 Assigned --> Verified: dispatcher releases unresponsive unit
 Assigned --> Acknowledged: assigned driver confirms
 Acknowledged --> EnRoute
 EnRoute --> AtScene
 AtScene --> Pending: request referral
 Pending --> AtScene: decline or expiry
 Pending --> Accepted: reserve one slot
 Accepted --> AtScene: reservation expires
 Accepted --> Transporting
 Transporting --> AtHospital
 AtHospital --> HandoverPending: paramedic submits reference
 HandoverPending --> Completed: hospital confirms
 AtScene --> Completed: no transport with reason
 Completed --> Closed: driver confirms readiness
```

Held denotes an issue on the active assignment. The underlying mission stage is preserved until dispatcher release. Release is also possible from Acknowledged and EnRoute. Once the crew arrives at the scene the ordinary referral and closure rules apply.

### Target lifecycle

```mermaid
stateDiagram-v2
 [*] --> Review
 Review --> Linked: duplicate confirmed
 Linked --> Review: undo
 Review --> Verified
 Verified --> Waiting: no eligible unit
 Waiting --> Verified: availability changes
 Verified --> Assigned
 Assigned --> Verified: dispatcher releases
 Assigned --> EnRoute: acknowledged
 EnRoute --> AtScene
 AtScene --> ReferralPending
 ReferralPending --> AtScene: declined or expired
 ReferralPending --> Transporting: accepted
 Transporting --> Handover
 Handover --> Completed
 AtScene --> Completed: documented no transport
 Completed --> Available: driver confirms readiness
```

Track mission state per vehicle in multi-unit cases. Preserve original witness reports. GPS updates require consent and an active shift. Reject out-of-order positions, flag stale after 30 seconds and exclude stale units. Never promise background GPS.

### Dispatch decisions

The dispatcher specifies exercise requirements at verification. Exclude unavailable, stale or unstaffed units and those missing any requested equipment or skill. Rank remaining units by road seconds to the incident and break ties by code. For each of ten representative points, retain the quickest two eligible responders by road time. When a candidate leaves, its backup takes over wherever that candidate was first. Use provider boundaries for each point. The operational map and the zone comparison serve different purposes.

```mermaid
flowchart TD
  Scene[Verified scene and requirements] --> Eligibility[Available and eligible units]
  Eligibility --> Fastest[OSRM scene routes]
  Eligibility --> Zones[Zone matrix for next generic call]
  Forecast[Latest synthetic forecast] --> Loss[Demand losing six-minute coverage]
  Zones --> Loss
  Loss --> Compare[Before and after for each choice]
  Fastest --> Compare
  Compare --> Review[Dispatcher review]
  Review --> Recheck[Lock fleet and recompute]
  Recheck -->|Changed| Review
  Recheck -->|Confirmed| Commit[Assignment and decision record]
  Commit --> Refresh[Post-commit refresh]
```

Joint matching groups the first twelve verified mission slots by original incident. All slots of a family inherit the same location and requirements. The optimizer assigns distinct units to the selected slots. With five to eight available units, the dispatcher gets joint matches without an exponential standby search. Pending standby orders exclude a unit from joint planning. Individual dispatch can still preempt such an order.

The API locks the fleet in code order during confirmation and recomputes the comparison. Choosing a different unit or proceeding without a road estimate requires a reason. A reason cannot bypass exclusions. This small-fleet lock strategy trades throughput for consistency and should be revisited before load testing.

Paramedics compare scene-to-facility routes for the requested resource. Only facilities with positive, fresh capacity qualify. The hospital makes the final reservation decision. Live ETAs use the most recent fresh unit position and switch to the accepted hospital during transport.

### Movement decisions

The online planner uses the last unobserved hour of a saved M07 forecast. Fresh, staffed, available units without pending moves enter the search. Express locks the fleet and site registry, rebuilds the proposal and compares its fingerprint. Assignment and shift end close pending orders transactionally. Map polygons illustrate nearest-site zones. Directed OSRM times to the representative points determine coverage.

```mermaid
stateDiagram-v2
 [*] --> Preview
 Preview --> Preview: pin or release a destination
 Preview --> Hold: infeasible or rejected
 Preview --> ReviewAgain: fleet or sites changed
 Preview --> Pending: approved after recheck
 Pending --> Arrived: driver confirms simulated arrival
 Pending --> Declined: driver declines
 Pending --> Superseded: assigned or shift ended
```
