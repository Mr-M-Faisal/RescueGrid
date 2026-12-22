CREATE TABLE standby_sites(
 id serial PRIMARY KEY,name text NOT NULL UNIQUE,
 lng double precision NOT NULL CHECK(lng BETWEEN 73.064 AND 73.137),
 lat double precision NOT NULL CHECK(lat BETWEEN 31.401 AND 31.446),
 enabled boolean NOT NULL DEFAULT true, UNIQUE(lng,lat));
INSERT INTO standby_sites(name,lng,lat) VALUES
 ('West station',73.073,31.425),('Central station',73.108,31.422),
 ('South station',73.09,31.41),('East station',73.12,31.433),
 ('University post',73.074,31.436),('Market post',73.098,31.417);
CREATE TABLE coverage_decisions(
 id uuid PRIMARY KEY,actor int NOT NULL REFERENCES users,
 forecast int NOT NULL REFERENCES demand_runs,
 created_at timestamptz NOT NULL DEFAULT now(),action text NOT NULL CHECK(action IN ('approve','reject')),
 details jsonb NOT NULL);
CREATE TABLE standby_orders(
 id serial PRIMARY KEY,decision uuid NOT NULL REFERENCES coverage_decisions,
 site int NOT NULL REFERENCES standby_sites,shift int NOT NULL REFERENCES shifts,
 vehicle text NOT NULL REFERENCES vehicles,created_at timestamptz NOT NULL DEFAULT now(),
 outcome text CHECK(outcome IN ('arrived','declined','assigned','ended')),ended_at timestamptz,
 UNIQUE(decision,vehicle));
CREATE UNIQUE INDEX one_pending_move ON standby_orders(vehicle) WHERE outcome IS NULL;
CREATE TABLE policy_studies(
 id serial PRIMARY KEY,owner_id int NOT NULL REFERENCES users,request_id uuid NOT NULL,
 forecast int NOT NULL REFERENCES demand_runs,created_at timestamptz NOT NULL DEFAULT now(),
 inputs jsonb NOT NULL,results jsonb NOT NULL,UNIQUE(owner_id,request_id));
