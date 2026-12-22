ALTER TABLE vehicles ADD COLUMN equipment text[] NOT NULL DEFAULT ARRAY['oxygen','monitor'],
 ADD COLUMN skills text[] NOT NULL DEFAULT ARRAY['basic','advanced'];
ALTER TABLE hospitals ADD COLUMN location geography(Point,4326) NOT NULL DEFAULT ST_SetSRID(ST_MakePoint(73.125,31.428),4326);
ALTER TABLE incidents ADD COLUMN needs text[] NOT NULL DEFAULT '{}';
ALTER TABLE assignments ADD COLUMN decision jsonb;
ALTER TABLE referrals ADD COLUMN recommendation jsonb;
