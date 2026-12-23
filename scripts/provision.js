import { migrate } from "./migrations.js";
import { hosted, pool, transaction, hash, secret } from "../apps/api/db.js";
if (!hosted) throw Error("Use the migration container");
try {
  await transaction(async (db) => {
    await migrate(db);
    if (
      !(await db.query("SELECT FROM pg_roles WHERE rolname='rg_api'")).rowCount
    ) {
      // secret() permits only 64 lowercase hexadecimal characters.
      await db.query(
        "CREATE ROLE rg_api LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD '" +
          secret("runtime") +
          "'",
      );
    }
    await db.query(`
 REVOKE CREATE ON SCHEMA public FROM PUBLIC;
 REVOKE ALL ON DATABASE rescuegrid FROM PUBLIC;
 GRANT CONNECT ON DATABASE rescuegrid TO rg_api;
 GRANT USAGE ON SCHEMA public TO rg_api;
 GRANT SELECT ON account_access,mission_reports,case_progress,possible_duplicates TO rg_api;
 GRANT SELECT,INSERT ON audit_log,events TO rg_api;
 GRANT SELECT,INSERT,UPDATE ON users,vehicles,incidents,reports,assignments,shifts,hospitals,referrals,handovers,duplicate_reviews,exercises,demand_runs,standby_sites,coverage_decisions,standby_orders,policy_studies,analytics_reports,notifications,report_reviews,organizations,account_settings TO rg_api;
 GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO rg_api`);
    if (!(await db.query("SELECT FROM users LIMIT 1")).rowCount) {
      await db.query(
        "INSERT INTO users(email,role,password_hash,organization) VALUES('admin@rescuegrid.test','admin',$1,1)",
        [await hash(secret("bootstrap"))],
      );
      await db.query("UPDATE account_settings SET signup=false,hours=2");
    }
  });
  console.log("Schema and permissions ready");
} catch (err) {
  console.error("Provisioning failed", err.code);
  process.exitCode = 1;
} finally {
  await pool.end();
}
