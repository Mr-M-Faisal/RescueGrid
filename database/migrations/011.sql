CREATE TABLE organizations(
 id serial PRIMARY KEY, name text NOT NULL,
 hospital int UNIQUE REFERENCES hospitals,
 area text NOT NULL DEFAULT 'Citywide' CHECK(area IN ('Citywide','West','East'))
);
CREATE UNIQUE INDEX provider_name ON organizations(lower(name)) WHERE hospital IS NULL;
INSERT INTO organizations(name) VALUES ('Faisalabad simulation network');
INSERT INTO organizations(name,hospital) SELECT name,id FROM hospitals ORDER BY id;

ALTER TABLE users ADD COLUMN organization int DEFAULT 1 REFERENCES organizations,
 ADD COLUMN enabled boolean NOT NULL DEFAULT true,
 ADD COLUMN generation int NOT NULL DEFAULT 0,
 ADD UNIQUE(id,organization);
UPDATE users SET organization=NULL WHERE role='citizen';
UPDATE users u SET organization=o.id FROM organizations o JOIN hospitals h ON o.hospital=h.id WHERE h.manager=u.id;
CREATE UNIQUE INDEX normalized_account ON users(lower(email));
ALTER TABLE vehicles ADD COLUMN organization int NOT NULL DEFAULT 1 REFERENCES organizations,
 ADD FOREIGN KEY(driver,organization) REFERENCES users(id,organization),
 ADD FOREIGN KEY(paramedic,organization) REFERENCES users(id,organization);

CREATE TABLE account_settings(
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 signup boolean NOT NULL DEFAULT true,
 hours int NOT NULL DEFAULT 8 CHECK(hours BETWEEN 1 AND 24),
 revision int NOT NULL DEFAULT 0
);
INSERT INTO account_settings DEFAULT VALUES;

CREATE VIEW account_access AS
 SELECT u.id,u.email,u.role,u.enabled,u.generation,
 CASE WHEN u.role<>'citizen' THEN o.id END organization,
 CASE WHEN u.role<>'citizen' THEN o.name END organization_name,
 CASE WHEN u.role<>'citizen' THEN o.area END area,o.hospital
 FROM users u LEFT JOIN organizations o ON o.id=u.organization
 WHERE u.role='citizen' OR (u.role='hospital' AND o.hospital IS NOT NULL)
 OR (u.role IN ('driver','paramedic') AND o.hospital IS NULL AND o.id IS NOT NULL)
 OR (u.role IN ('admin','dispatcher') AND o.id=1);
