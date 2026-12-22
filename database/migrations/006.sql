CREATE TABLE demand_runs (
  id serial PRIMARY KEY,
  owner_id int NOT NULL REFERENCES users,
  request_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  seed int NOT NULL CHECK (seed >= 0),
  snapshot jsonb NOT NULL CHECK (snapshot->>'simulated' = 'true'),
  UNIQUE (owner_id, request_id)
);
