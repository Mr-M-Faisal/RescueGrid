import { register } from "../../backend/src/routes/allocation.js";
import { readFileSync } from "node:fs";
import { migrate } from "./migrations.js";
import { hosted, pool, transaction, hash, secret } from "../../backend/src/config/db.js";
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
      if (process.argv.includes("--presentation")) {
        const passwords = JSON.parse(readFileSync("/run/secrets/presentation","utf8"));
        const roles = ["citizen","dispatcher","hospital","driver","paramedic"];
        const values = roles.map(r=>passwords[r]);
        if (!values.every(v=>typeof v==="string" && /^[a-f0-9]{64}$/.test(v)) ||
            new Set([...values,secret("bootstrap"),secret("owner"),secret("runtime")]).size!==8)
          throw Error("Invalid presentation credentials");
        for (const role of roles.slice(0,2))
          await db.query("INSERT INTO users(email,role,organization,password_hash) VALUES($1,$2,$3,$4)",
            [role+"-demo@rescuegrid.test",role,role==="citizen"?null:1,await hash(passwords[role])]);
        await register(db,{kind:"unit", code:"RG-190",skills:["basic","advanced","rescue"], equipment:["monitor","oxygen","extrication"],passwords});
        await register(db,{kind:"hospital",name:"Simulation Teaching Hospital",base:"University Road",passwords});
        await db.query("UPDATE hospitals SET beds=4,icu=2,ventilators=1,updated_at=now(),revision=revision+1 WHERE name='Simulation Teaching Hospital'");
      }
    }
  });
  console.log("Schema and permissions ready");
} catch (err) {
  console.error("Provisioning failed", err.code);
  process.exitCode = 1;
} finally {
  await pool.end();
}
