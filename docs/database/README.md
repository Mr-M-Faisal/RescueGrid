# Storage model

### Milestone 17 · Hosted roles

The deployment uses the same 001–011 migration ledger and transaction lock as development. The one-shot job authenticates as rg_owner, applies pending SQL, grants the API role access to explicitly named application relations and provisions only an empty user table. The rg_api login cannot create roles, databases or public schema objects. It has sequence usage, read-only projection views, append and read access to events and audit_log, and no DELETE or migration writes. The API never receives the owner password. The [recovery drill](../deployment/release.md#recovery) restores to separate databases.

### Milestone 16 · Recovery and confirmation

No migration. Event IDs identify updates. Alerts reuse the unique recipient and source pair. Crew contact uses assignment and user ID. A capacity request locks the hospital row, checks its revision and freshness, then queues one alert per enabled hospital account. Publishing resolves alerts for that revision in the same transaction. Rehearsal frames stay in memory.

### Milestone 14 · Decision evidence

No schema migration is required. The existing assignments.decision JSON stores the fastest eligible route, candidate times and exclusions, alternative reason and a review object. Candidate summaries include lost zones, newly opened twelve-minute gaps, expected calls at risk, extra seconds and the bounded comparison score when available. The selected review preserves before and after responders for each synthetic zone, elapsed server calculation time, forecast ID and optional joint-match summary. Precise vehicle and incident positions, route geometry and the review token are excluded. Existing decisions without review remain readable.

### Migration 011

The central organization has ID 1. Each hospital gets a distinct organization with a unique hospital reference. Existing managers are linked during migration. Crew members and vehicles share composite foreign keys on user ID and organization. Citizens have no operational membership. The account_access view returns valid role and organization combinations. No password material enters the directory projection.

Users have an enabled flag and a session generation. Password or access changes advance the generation. The single account_settings row holds signup availability, session hours and a revision for concurrent edits. The access and settings audit entries contain IDs and policy values only.

```mermaid
erDiagram
  ORGANIZATIONS o|--o{ USERS : authorizes
  ORGANIZATIONS ||--o{ VEHICLES : operates
  HOSPITALS o|--|| ORGANIZATIONS : identifies
  USERS ||--o{ AUDIT_LOG : changes
```

### Migration 010

`report_reviews` records one clarification request and answer per original incident, plus the current dispatcher correction. The incident lock serializes these writes. Timestamped events retain prior correction landmarks and actors. Original report coordinates stay unchanged. The `mission_reports` view resolves a correction for the root and every casualty. Duplicate candidates exclude child missions. New analytics snapshots use the effective location. Saved reports retain their historical results.

Hospital service codes default to all three existing resource types. Pausing a service preserves free counts and reservations. A partial index covers unreviewed declined and expired referrals. New expiries store their own time. For earlier records the queue falls back to the decision or request time.

```mermaid
erDiagram
  INCIDENTS ||--o| REPORT_REVIEWS : clarifies
  USERS ||--o{ REPORT_REVIEWS : reviews
  HOSPITALS ||--o{ REFERRALS : receives
  USERS o|--o{ REFERRALS : acknowledges_failure
```

The first migration creates users, vehicles, incidents, reports, assignments and events. The runner owns migrations. PostGIS supplies spatial_ref_sys. Each report uses a client UUID and a WGS84 geography point from a fictional landmark. An advisory lock serializes retries. Assignment locks the case, checks duty and relies on a partial unique vehicle index until release. Events and state commit together. Redis sessions default to eight hours.

### Migration 002

Reports accept a citizen ID or a unique SHA-256 digest of a guest key with an expiry. Guest events use a null actor. Incident verification records the reviewer and time. Coordinates are WGS84 longitude then latitude, bounded by the exercise area. Shifts record start and end. A partial unique index allows one open shift per unit. New vehicles start off duty. Migration preserves active assignments with an open shift and initializes their simulated marker at Clock Tower. End of shift clears the current position. Assignment and shift changes lock the vehicle row to serialize eligibility checks.

### Migration 003

Vehicles link to the demo paramedic and store only the latest shift location, source, accuracy and time. Ending duty clears the location. The API enforces shift ownership, sample ordering, freshness and spatial bounds. The seed links RG-01 and Canal Simulation Hospital to the corresponding demo users without resetting existing inventory.

- hospitals stores the managing account, free emergency beds, ICU beds, ventilators, update time and revision.
- referrals records each attempt, requested resource, expiry, decision, reason and responsible staff. One active referral per incident is enforced by a partial unique index. A conditional inventory update reserves the last slot atomically. A declined request does not consume inventory.
- handovers records one unique simulation reference per referral with separate submission and receipt timestamps and staff IDs.
- events records each incident transition and a detail field for staff. audit_log captures shift changes and capacity publications. The admin feed combines both and reads the most recent 100 entries.

An accepted hold expires before transport if unused. During transport it remains reserved until receipt. After receipt the slot is occupied and staff explicitly update the free inventory when appropriate. Each referral covers one resource for one simulated transfer.

### Migration 004

Vehicles carry equipment and skills. Hospital locations use PostGIS geography. Incidents store dispatcher requirements. Assignments store a JSON decision snapshot with selected alternative reason, recommendation and candidate times or exclusions. Referrals preserve the destination comparison. Neither snapshot includes route geometry or precise vehicle coordinates. Historical rows can lack snapshots.

### Migration 005

The reported incident doubles as mission 1. Verification creates additional missions with distinct IDs and unique (parent_id, slot) pairs. Each mission retains the existing assignment, referral and handover constraints. mission_reports resolves the common report. case_progress aggregates workload and public status. possible_duplicates derives spatial candidates. duplicate_reviews keeps the latest decision per pair and audit_log retains the decision history. Each exercise stores config and a snapshot of inputs, road times, distances and results in JSONB.

```mermaid
erDiagram
  REPORTS |o--|| INCIDENTS : originates
  INCIDENTS ||--o{ INCIDENTS : additional_missions
  INCIDENTS ||--o{ DUPLICATE_REVIEWS : original
  INCIDENTS ||--o{ DUPLICATE_REVIEWS : witness
  INCIDENTS ||--o| ASSIGNMENTS : reserves
  USERS ||--o{ EXERCISES : creates
```

### Migration 006

demand_runs stores the author, creation timestamp, nonnegative seed, request UUID and a synthetic JSONB snapshot. The unique author and request UUID pair protects retries. A snapshot includes the software version, time boundaries, zone labels, site coordinates, complete hourly counts, both prediction series, validation and test errors and the selected model per zone. The API saves the audit event in the same transaction. There are no operational incident, patient, vehicle or facility joins.

```mermaid
erDiagram
  USERS ||--o{ DEMAND_RUNS : trains
  USERS ||--o{ AUDIT_LOG : performs
```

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

### Migration 007

standby_sites stores fictional site coordinates, names and enabled state. coverage_decisions stores the dispatcher, time, forecast, decision and reviewed snapshot under a request UUID. standby_orders links a request to a shift and vehicle. A partial unique index enforces one pending request per vehicle. Arrival, decline, assignment or shift end records an outcome and end time. policy_studies persists forecast profiles, sites, road matrices, rules, seeds and results with a unique owner and UUID pair.

```mermaid
erDiagram
  USERS ||--o{ COVERAGE_DECISIONS : reviews
  DEMAND_RUNS ||--o{ COVERAGE_DECISIONS : informs
  COVERAGE_DECISIONS ||--o{ STANDBY_ORDERS : authorizes
  STANDBY_SITES ||--o{ STANDBY_ORDERS : receives
  SHIFTS ||--o{ STANDBY_ORDERS : limits
  VEHICLES ||--o{ STANDBY_ORDERS : follows
  DEMAND_RUNS ||--o{ POLICY_STUDIES : weights
  USERS ||--o{ POLICY_STUDIES : initiates
```

### Migration 008

analytics_reports stores an owner ID, request UUID, timestamp, normalized filters and ordered JSONB tables. A unique owner and request pair prevents duplicate saves. An owner and ID index supports history. Partial root-period and referral indexes support filtering. The service reads the operational tables under repeatable read and saves the snapshot and audit event together. A concurrent retry can recover the committed row after a uniqueness conflict.

```mermaid
erDiagram
  USERS ||--o{ ANALYTICS_REPORTS : owns
  USERS ||--o{ AUDIT_LOG : generates
```

Zone assignment uses nearest-site PostGIS geography distance. Reports omit precise positions, user identities, witness links, tracking secrets, free-text reasons and handover references. Download bytes are generated in memory and do not enter database storage. Saved historical values persist independently of later status changes.

### Migration 009

The partial unique index active_incident complements active_vehicle. A pre-scene release timestamps the old assignment, records the dispatcher and reason, and moves the incident back to Verified in the same transaction. Driver issue, note and timestamp stay with the assignment. The dashboard excludes dispatcher-released rows while analytics retains actual busy intervals. Ordinary completion keeps the crew's completed history.

The notifications table is the local inbox and delivery queue. A unique recipient and source pair prevents duplicate notices. Event writes and their inbox rows commit together. Periodic checks create separate time-based alerts. A worker claims due unread rows, advances retry_at and emits only IDs after the query commits. The recipient can reread the inbox after a restart even if no socket received the first notification.

```mermaid
erDiagram
  INCIDENTS ||--o{ ASSIGNMENTS : history
  VEHICLES ||--o{ ASSIGNMENTS : serves
  USERS ||--o{ NOTIFICATIONS : receives
  INCIDENTS o|--o{ NOTIFICATIONS : concerns
  VEHICLES o|--o{ NOTIFICATIONS : concerns
```
