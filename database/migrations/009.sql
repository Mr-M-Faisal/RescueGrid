CREATE UNIQUE INDEX active_incident ON assignments(incident) WHERE released_at IS NULL;
ALTER TABLE assignments
 ADD COLUMN issue text CHECK(issue IN ('Declined','Breakdown')),
 ADD COLUMN issue_note text,
 ADD COLUMN issue_at timestamptz,
 ADD COLUMN released_by int REFERENCES users,
 ADD COLUMN release_note text,
 ADD CONSTRAINT recorded_issue CHECK ((issue IS NULL AND issue_note IS NULL AND issue_at IS NULL) OR (issue IS NOT NULL AND issue_note IS NOT NULL AND issue_at IS NOT NULL)),
 ADD CONSTRAINT recorded_release CHECK ((released_by IS NULL AND release_note IS NULL) OR (released_by IS NOT NULL AND release_note IS NOT NULL AND released_at IS NOT NULL));

CREATE TABLE notifications (
 id serial PRIMARY KEY,
 recipient int NOT NULL REFERENCES users,
 incident int REFERENCES incidents,
 vehicle text REFERENCES vehicles,
 kind text NOT NULL,
 source text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 read_at timestamptz,
 retry_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(recipient,source)
);
CREATE INDEX pending_notifications ON notifications(retry_at) WHERE read_at IS NULL;
CREATE INDEX inbox ON notifications(recipient,id DESC) WHERE read_at IS NULL;
