CREATE TABLE analytics_reports (
 id serial PRIMARY KEY,
 owner_id int NOT NULL REFERENCES users,
 request_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 filters jsonb NOT NULL,
 snapshot jsonb NOT NULL,
 UNIQUE(owner_id,request_id)
);
CREATE INDEX report_history ON analytics_reports(owner_id,id DESC);
CREATE INDEX root_period ON incidents(created_at) WHERE parent_id IS NULL AND merged_into IS NULL;
CREATE INDEX referral_mission ON referrals(incident);
