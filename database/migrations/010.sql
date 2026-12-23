CREATE TABLE report_reviews (
 incident int PRIMARY KEY REFERENCES incidents,
 requested_by int REFERENCES users, requested_at timestamptz,
 answer text, answered_at timestamptz,
 corrected_by int REFERENCES users, corrected_at timestamptz,
 landmark text, location geography(Point,4326),
 CHECK ((requested_by IS NULL) = (requested_at IS NULL)),
 CHECK ((answer IS NULL) = (answered_at IS NULL) AND (answer IS NULL OR requested_by IS NOT NULL)),
 CHECK ((corrected_by IS NULL) = (corrected_at IS NULL) AND
 (location IS NULL) = (corrected_by IS NULL) AND (landmark IS NULL) = (location IS NULL))
);
CREATE OR REPLACE VIEW mission_reports AS
 SELECT i.id incident,r.citizen,r.category,coalesce(c.landmark,r.landmark) landmark,
 coalesce(c.location,r.location) location,r.casualties,r.tracking_hash
 FROM incidents i JOIN reports r ON r.incident=coalesce(i.parent_id,i.id)
 LEFT JOIN report_reviews c ON c.incident=r.incident;

ALTER TABLE hospitals ADD COLUMN services text[] NOT NULL DEFAULT ARRAY['beds','icu','ventilators']
 CHECK (services <@ ARRAY['beds','icu','ventilators']);
ALTER TABLE referrals ADD COLUMN reviewed_by int REFERENCES users, ADD COLUMN reviewed_at timestamptz,
 ADD COLUMN expired_at timestamptz,
 ADD CONSTRAINT reviewed_failure CHECK ((reviewed_by IS NULL) = (reviewed_at IS NULL)
 AND (reviewed_at IS NULL OR status IN ('Declined','Expired')));
CREATE INDEX referral_review_queue ON referrals(id) WHERE reviewed_at IS NULL AND status IN ('Declined','Expired');
CREATE OR REPLACE VIEW possible_duplicates AS
 SELECT w.id witness,o.id original,round(ST_Distance(a.location,b.location))::int meters,
 round(extract(epoch from w.created_at-o.created_at))::int seconds,
 a.category,a.landmark witness_place,b.landmark original_place,
 a.casualties witness_count,b.casualties original_count
 FROM incidents w JOIN mission_reports a ON a.incident=w.id
 JOIN mission_reports b ON b.category=a.category AND b.incident<w.id AND ST_DWithin(a.location,b.location,150)
 JOIN incidents o ON o.id=b.incident
 WHERE w.parent_id IS NULL AND o.parent_id IS NULL AND w.status='Reported' AND w.merged_into IS NULL AND o.merged_into IS NULL
 AND NOT EXISTS(SELECT FROM incidents child WHERE child.merged_into=w.id)
 AND abs(extract(epoch from w.created_at-o.created_at))<=600
 AND NOT EXISTS(SELECT FROM incidents m WHERE coalesce(m.parent_id,m.id)=o.id GROUP BY coalesce(m.parent_id,m.id) HAVING bool_and(m.status='Closed'));
