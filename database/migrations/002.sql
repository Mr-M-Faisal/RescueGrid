ALTER TABLE incidents DROP CONSTRAINT incidents_status_check,
 ADD CONSTRAINT incidents_status_check CHECK(status IN ('Reported','Verified','Assigned','Acknowledged','Closed')),
 ADD COLUMN verified_by int REFERENCES users,
 ADD COLUMN verified_at timestamptz;
ALTER TABLE reports ALTER COLUMN citizen DROP NOT NULL,
 ADD COLUMN tracking_hash text UNIQUE,
 ADD COLUMN expires_at timestamptz,
 ADD CONSTRAINT reporter CHECK ((citizen IS NULL) = (tracking_hash IS NOT NULL) AND (tracking_hash IS NULL) = (expires_at IS NULL));
ALTER TABLE events ALTER COLUMN actor DROP NOT NULL;
ALTER TABLE vehicles ALTER COLUMN on_duty SET DEFAULT false,
 ADD COLUMN position geography(Point,4326),
 ADD COLUMN located_at timestamptz;
UPDATE vehicles SET on_duty=EXISTS(SELECT FROM assignments WHERE vehicle=code AND released_at IS NULL);
CREATE TABLE shifts(id serial PRIMARY KEY, vehicle text NOT NULL REFERENCES vehicles, driver int NOT NULL REFERENCES users,
 started_at timestamptz NOT NULL DEFAULT now(), ended_at timestamptz);
CREATE UNIQUE INDEX shift_open ON shifts(vehicle) WHERE ended_at IS NULL;
INSERT INTO shifts(vehicle,driver) SELECT code,driver FROM vehicles WHERE on_duty;
UPDATE vehicles SET position=ST_SetSRID(ST_MakePoint(73.079,31.418),4326), located_at=now() WHERE on_duty;
