# Storage model

The first migration creates users, vehicles, incidents, reports, assignments and events. The runner owns migrations. PostGIS supplies spatial_ref_sys. Each report uses a client UUID and a WGS84 geography point from a fictional landmark. An advisory lock serializes retries. Assignment locks the case, checks duty and relies on a partial unique vehicle index until release. Events and state commit together. Redis sessions expire after eight hours.

### Migration 002

Reports accept a citizen ID or a unique SHA-256 digest of a guest key with an expiry. Guest events use a null actor. Incident verification records the reviewer and time. Coordinates are WGS84 longitude then latitude, bounded by the exercise area. Shifts record start and end. A partial unique index allows one open shift per unit. New vehicles start off duty. Migration preserves active assignments with an open shift and initializes their simulated marker at Clock Tower. End of shift clears the current position. Assignment and shift changes lock the vehicle row to serialize eligibility checks.

### Proposed full relationship model

The diagram includes future entities. Consult database/migrations for the exact installed schema. Join entities represent memberships or decisions with timestamps. All scenario-specific data will be partitioned by scenario before replay.

```mermaid
erDiagram
 organizations ||--o{ users : employs
 roles ||--o{ users : authorizes
 roles ||--o{ role_permissions : grants
 permissions ||--o{ role_permissions : defines
 organizations ||--o{ stations : runs
 organizations ||--o{ hospitals : runs
 zones ||--o{ stations : contains
 zones ||--o{ standby_points : contains
 stations ||--o{ vehicles : bases
 vehicles ||--o{ shifts : serves
 users ||--o{ shifts : crews
 shifts ||--o{ positions : samples
 vehicles ||--o{ vehicle_capabilities : has
 capabilities ||--o{ vehicle_capabilities : qualifies
 users o|--o{ reports : submits
 incidents ||--|{ reports : groups
 reports ||--o{ attachments : includes
 reports ||--o{ tracking_tokens : permits
 reports ||--o{ duplicate_reviews : compares
 users ||--o{ duplicate_reviews : reviews
 incidents ||--o{ incident_needs : requests
 capabilities ||--o{ incident_needs : specifies
 incidents ||--o{ assignments : receives
 vehicles ||--o{ assignments : performs
 users ||--o{ assignments : approves
 assignments ||--o{ route_estimates : follows
 incidents ||--o{ events : records
 users ||--o{ events : acts
 events ||--o{ notifications : queues
 users ||--o{ notifications : receives
 users ||--o{ audit_log : changes
 incidents ||--o{ referrals : needs
 hospitals ||--o{ referrals : answers
 hospitals ||--o{ capacity_snapshots : publishes
 capacity_snapshots ||--o{ resources : counts
 referrals ||--o{ reservations : holds
 resources ||--o{ reservations : reserves
 referrals ||--o| handovers : confirms
 assignments ||--o{ handovers : delivers
 scenarios ||--o{ runs : repeats
 policies ||--o{ runs : controls
 runs ||--o{ incidents : simulates
 zones ||--o{ incidents : locates
 runs ||--o{ metrics : measures
 models ||--o{ forecasts : predicts
 zones ||--o{ forecasts : covers
 runs ||--o{ forecasts : evaluates
 runs ||--o{ plans : proposes
 plans ||--o{ relocations : suggests
 vehicles ||--o{ relocations : moves
 standby_points ||--o{ relocations : destination
 users ||--o{ exports : requests
 runs ||--o{ exports : summarizes
```

Use immutable capacity snapshots, expiring reservations and transactional inventory checks. Persist policy, random seed, model version and scenario inputs per run. Add an outbox and replay cursor before relying on guaranteed delivery.
