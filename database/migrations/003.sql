ALTER TABLE incidents DROP CONSTRAINT incidents_status_check,
 ADD CONSTRAINT incidents_status_check CHECK(status IN ('Reported','Verified','Assigned','Acknowledged','En route','At scene','Referral pending','Accepted','Transporting','At hospital','Handover pending','Completed','Closed'));
ALTER TABLE vehicles ADD COLUMN paramedic int UNIQUE REFERENCES users,
 ADD COLUMN gps boolean NOT NULL DEFAULT false, ADD COLUMN accuracy real;
CREATE TABLE hospitals(id serial PRIMARY KEY, name text UNIQUE NOT NULL, manager int UNIQUE REFERENCES users,
 beds int NOT NULL DEFAULT 0 CHECK(beds>=0), icu int NOT NULL DEFAULT 0 CHECK(icu>=0),
 ventilators int NOT NULL DEFAULT 0 CHECK(ventilators>=0), updated_at timestamptz, revision int NOT NULL DEFAULT 0);
CREATE TABLE referrals(id serial PRIMARY KEY, incident int NOT NULL REFERENCES incidents, hospital int NOT NULL REFERENCES hospitals,
 resource text NOT NULL CHECK(resource IN ('beds','icu','ventilators')), requested_by int NOT NULL REFERENCES users,
 requested_at timestamptz DEFAULT now(), decision_by int REFERENCES users, decision_at timestamptz,
 status text NOT NULL CHECK(status IN ('Pending','Accepted','Declined','Expired','Transporting','Received')),
 expires_at timestamptz, reason text);
CREATE UNIQUE INDEX active_referral ON referrals(incident) WHERE status IN ('Pending','Accepted','Transporting');
CREATE TABLE handovers(referral int PRIMARY KEY REFERENCES referrals, reference text UNIQUE NOT NULL, paramedic int NOT NULL REFERENCES users,
 submitted_at timestamptz DEFAULT now(), received_by int REFERENCES users, received_at timestamptz);
CREATE TABLE audit_log(id serial PRIMARY KEY, actor int REFERENCES users, action text NOT NULL, details jsonb NOT NULL, occurred_at timestamptz DEFAULT clock_timestamp());
CREATE INDEX incident_history ON events(incident,id);
ALTER TABLE events ADD COLUMN detail text;
