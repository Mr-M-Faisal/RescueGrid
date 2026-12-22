ALTER TABLE incidents
 ADD COLUMN parent_id int REFERENCES incidents,
 ADD COLUMN merged_into int REFERENCES incidents,
 ADD COLUMN slot int NOT NULL DEFAULT 1 CHECK(slot BETWEEN 1 AND 99),
 ADD CONSTRAINT valid_family CHECK((parent_id IS NULL AND slot=1) OR (parent_id IS NOT NULL AND slot>1 AND merged_into IS NULL)),
 ADD UNIQUE(parent_id,slot);
CREATE INDEX linked_witness ON incidents(merged_into);
CREATE TABLE duplicate_reviews(
 witness int REFERENCES incidents, original int REFERENCES incidents,
 decision text NOT NULL CHECK(decision IN ('merge','separate','undo')),
 reviewer int NOT NULL REFERENCES users, reviewed_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(witness,original), CHECK(witness>original));
CREATE VIEW mission_reports AS
 SELECT i.id incident,r.citizen,r.category,r.landmark,r.location,r.casualties,r.tracking_hash
 FROM incidents i JOIN reports r ON r.incident=coalesce(i.parent_id,i.id);
CREATE VIEW case_progress AS
 WITH groups AS (
 SELECT coalesce(parent_id,id) root,count(*)::int requested,
 count(*) FILTER(WHERE status='Verified')::int outstanding,
 count(*) FILTER(WHERE status='Closed')::int finished,
 count(*) FILTER(WHERE status NOT IN ('Verified','Reported','Closed'))::int active
 FROM incidents WHERE merged_into IS NULL GROUP BY 1)
 SELECT i.id,g.*,CASE WHEN g.finished=g.requested THEN 'Closed'
 WHEN g.requested>1 AND (g.active+g.finished)>0 THEN 'Response in progress'
 ELSE lead.status END public_status
 FROM incidents i JOIN groups g ON g.root=coalesce(i.merged_into,i.parent_id,i.id)
 JOIN incidents lead ON lead.id=g.root;
CREATE VIEW possible_duplicates AS
 SELECT w.id witness,o.id original,round(ST_Distance(a.location,b.location))::int meters,
 round(extract(epoch from w.created_at-o.created_at))::int seconds,
 a.category,a.landmark witness_place,b.landmark original_place,
 a.casualties witness_count,b.casualties original_count
 FROM incidents w JOIN reports a ON a.incident=w.id
 JOIN reports b ON b.category=a.category AND b.incident<w.id AND ST_DWithin(a.location,b.location,150)
 JOIN incidents o ON o.id=b.incident
 WHERE w.status='Reported' AND w.merged_into IS NULL AND o.merged_into IS NULL
 AND NOT EXISTS(SELECT FROM incidents child WHERE child.merged_into=w.id)
 AND abs(extract(epoch from w.created_at-o.created_at))<=600
 AND NOT EXISTS(SELECT FROM incidents m WHERE coalesce(m.parent_id,m.id)=o.id GROUP BY coalesce(m.parent_id,m.id) HAVING bool_and(m.status='Closed'));
CREATE TABLE exercises(id serial PRIMARY KEY, owner_id int NOT NULL REFERENCES users, created_at timestamptz NOT NULL DEFAULT now(), config jsonb NOT NULL, replay jsonb NOT NULL);
