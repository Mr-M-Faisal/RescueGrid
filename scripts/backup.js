import fs from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { parseEnv } from "node:util";

const production = process.argv.includes("--production");
if (production) process.env.RG_TAG ??= "maintenance";
const compose = production
  ? [
      "--env-file",
      ".local/production/settings.env",
      "-f",
      "compose.production.yaml",
    ]
  : [];
const { POSTGRES_USER: user, POSTGRES_DB: source } = production
  ? { POSTGRES_USER: "rg_owner", POSTGRES_DB: "rescuegrid" }
  : parseEnv(fs.readFileSync(".env", "utf8"));
const run = (args, stdio) =>
  execFileSync("docker", ["compose", ...compose, "exec", "-T", "db", ...args], {
    stdio,
  });
const query = (db, sql) =>
  run([
    "psql",
    "-XAt",
    "-v",
    "ON_ERROR_STOP=1",
    "-U",
    user,
    "-d",
    db,
    "-c",
    sql,
  ])
    .toString()
    .trim();
const id = randomUUID().replaceAll("-", "");
const clone = "rg_restore_" + id;
fs.mkdirSync(".local/backups", { recursive: true, mode: 0o700 });
const file =
  ".local/backups/" + (production ? "hosted" : "demo") + "-" + id + ".dump";
const count =
  "SELECT (SELECT count(*) FROM migrations),(SELECT count(*) FROM users),(SELECT count(*) FROM incidents),(SELECT count(*) FROM reports),(SELECT count(*) FROM assignments)";
const before = query(source, count);
const out = fs.openSync(file, "wx", 0o600);
try {
  run(
    ["pg_dump", "-Fc", "--no-owner", "--no-acl", "-U", user, source],
    ["ignore", out, "inherit"],
  );
} finally {
  fs.closeSync(out);
}
const digest = createHash("sha256");
for await (const chunk of fs.createReadStream(file)) digest.update(chunk);
fs.writeFileSync(file + ".sha256", digest.digest("hex") + "\n", {
  flag: "wx",
  mode: 0o600,
});
run(["createdb", "-U", user, "-T", "template0", clone]);
const input = fs.openSync(file, "r");
try {
  run(
    ["pg_restore", "-1", "--no-owner", "--no-acl", "-U", user, "-d", clone],
    [input, "ignore", "inherit"],
  );
} finally {
  fs.closeSync(input);
}
if (query(clone, count) !== before)
  throw Error("Counts changed. Quiesce writes and repeat verification.");
console.log(
  "Verified backup",
  file,
  "restored to",
  clone,
  "migrations/users/incidents/reports/assignments",
  before,
);
if (!production && process.argv.includes("--rehearse")) {
  execFileSync(process.execPath, ["scripts/manage.js", "migrate"], {
    env: { ...process.env, POSTGRES_DB: clone },
    stdio: "inherit",
  });
  const after = query(clone, count);
  if (after.split("|").slice(1).join() !== before.split("|").slice(1).join())
    throw Error("Record counts changed");
  console.log("Rehearsal passed", after);
}
