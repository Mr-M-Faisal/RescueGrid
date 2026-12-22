# One application for Faisalabad

A fast response to one call can leave the next zone uncovered. The project will compare dispatch and relocation policies while keeping a human dispatcher responsible for every assignment. All records are synthetic.

```mermaid
flowchart LR
  P[Next.js role PWA] -->|REST| A[Express API]
  A -->|Socket.IO invalidation| P
  A --> DB[(PostgreSQL and PostGIS)]
  A --> R[(Redis sessions)]
  S[Python simulator] -. scenarios .-> A
  A -. forecasts and OR-Tools .-> F[FastAPI]
  A -. road time .-> O[OSRM]
  P -->|optional street tiles| M[MapLibre and OpenStreetMap]
  A -. outbox .-> Q[BullMQ and test inbox]
  A -. sample media .-> B[MinIO or S3]
```

Solid lines are implemented. One browser application uses two local ports. Future HTTPS deployment will proxy both services on one origin. The public hero uses original SVG geometry. Operational maps use a local simulated MapLibre grid with optional attributed OSM street tiles. Routing is deferred. Tailwind, JavaScript shadcn conventions, Lucide and Motion share the same theme variables.

### Permissions

| Route | Read scope | Allowed now | Planned authority |
|---|---|---|---|
| /citizen | Own reports | Submit and track | Citizen-only registration |
| /report and /track | One guest link | Submit and read status | Arrival estimate |
| /dispatcher | Single demo area | Verify, assign fresh units and monitor timelines | Override with reason, escalate and review duplicates |
| /driver | Own vehicle missions | Shift, foreground GPS, simulation, mission transitions and release | Breakdown escalation |
| /paramedic | Linked ambulance | Referrals, no transport and simulated handover | Multiple crews |
| /hospital | Managed facility | Publish capacity, decide referrals, confirm receipt | Multiple facilities |
| /admin | Operational history | Read latest audit entries | Organizations, staff, roles, fleets and exercises with audit |

API sessions authorize one role. The URL selects a view only. Add organization and area checks before adding another organization. Staff provisioning will be administrative.

### Current incident lifecycle

```mermaid
stateDiagram-v2
 [*] --> Reported: citizen or guest submits once
 Reported --> Verified: dispatcher reviews report and pin
 Verified --> Assigned: dispatcher reserves on-duty free unit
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
 Assigned --> Verified: released or declined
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
