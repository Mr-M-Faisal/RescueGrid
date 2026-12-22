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
  P -. attributed tiles .-> M[MapLibre and OpenStreetMap]
  A -. outbox .-> Q[BullMQ and test inbox]
  A -. sample media .-> B[MinIO or S3]
```

Solid lines are implemented. One browser application uses two local ports. Future HTTPS deployment will proxy both services on one origin. The schematic uses original SVG geometry. No route engine or external map is called. Tailwind, JavaScript shadcn conventions, Lucide and Motion share the same theme variables.

### Permissions

| Route | Read scope | Allowed now | Planned authority |
|---|---|---|---|
| /citizen | Own reports | Submit and track | Citizen-only registration, guest private links |
| /dispatcher | Single demo area | Assign and end acknowledged exercise | Verify, override with reason, escalate and review duplicates |
| /driver | Own vehicle missions | Acknowledge | Shift, foreground GPS, mission transitions |
| /paramedic | Empty | Sign in | Assigned crew referrals and fictional handovers |
| /hospital | Empty | Sign in | Own facility capacity and referrals |
| /admin | Empty | Sign in | Organizations, staff, roles, fleets and exercises with audit |

API sessions authorize one role. The URL selects a view only. Add organization and area checks before adding another organization. Staff provisioning will be administrative.

### Current incident lifecycle

```mermaid
stateDiagram-v2
 [*] --> Reported: citizen submits once
 Reported --> Assigned: dispatcher reserves free unit
 Assigned --> Acknowledged: assigned driver confirms
 Acknowledged --> Closed: dispatcher ends exercise and releases unit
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

Track mission state per vehicle in multi-unit cases. Preserve original witness reports. Future location updates require consent and an active shift. Reject out-of-order positions, flag stale after 30 seconds and exclude stale units. Never promise background GPS.
