import fs from "node:fs";
export async function migrate(db) {
  await db.query("SELECT pg_advisory_xact_lock(874311)");
  await db.query(
    "CREATE TABLE IF NOT EXISTS migrations(name text PRIMARY KEY)",
  );
  for (const name of fs
    .readdirSync("database/migrations")
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    if (
      (await db.query("SELECT 1 FROM migrations WHERE name=$1", [name]))
        .rowCount
    )
      continue;
    await db.query(fs.readFileSync("database/migrations/" + name, "utf8"));
    await db.query("INSERT INTO migrations VALUES ($1)", [name]);
  }
}
