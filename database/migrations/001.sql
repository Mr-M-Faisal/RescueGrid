CREATE EXTENSION IF NOT EXISTS postgis;
CREATE TABLE users(id serial PRIMARY KEY, email text UNIQUE NOT NULL, role text NOT NULL CHECK(role IN ('citizen','dispatcher','driver','hospital','paramedic','admin')), password_hash text NOT NULL);
CREATE TABLE vehicles(code text PRIMARY KEY, driver int UNIQUE NOT NULL REFERENCES users, on_duty boolean NOT NULL DEFAULT true);
CREATE TABLE incidents(id serial PRIMARY KEY, status text NOT NULL DEFAULT 'Reported' CHECK(status IN ('Reported','Assigned','Acknowledged','Closed')), created_at timestamptz DEFAULT now());
CREATE TABLE reports(id uuid PRIMARY KEY, citizen int NOT NULL REFERENCES users, incident int NOT NULL REFERENCES incidents, category text NOT NULL, landmark text NOT NULL, location geography(Point,4326) NOT NULL, casualties int NOT NULL CHECK(casualties BETWEEN 1 AND 99));
CREATE INDEX report_location ON reports USING gist(location);
CREATE TABLE assignments(id serial PRIMARY KEY, incident int REFERENCES incidents NOT NULL, vehicle text REFERENCES vehicles NOT NULL, dispatcher int REFERENCES users NOT NULL, assigned_at timestamptz DEFAULT now(), acknowledged_at timestamptz, released_at timestamptz);
CREATE UNIQUE INDEX active_vehicle ON assignments(vehicle) WHERE released_at IS NULL;
CREATE TABLE events(id serial PRIMARY KEY, incident int NOT NULL REFERENCES incidents, actor int NOT NULL REFERENCES users, status text NOT NULL, occurred_at timestamptz DEFAULT now());
