import { fork, execFileSync } from "node:child_process";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { get } from "node:https";
import assert from "node:assert/strict";
import { pool } from "../../backend/src/config/db.js";

const database = "rg_https_" + crypto.randomUUID().replaceAll("-", "");
const env = {
  ...process.env,
  RG_HOST: "127.0.0.1",
  POSTGRES_DB: database,
  DEMO_PASSWORD: crypto.randomUUID(),
  TEST_HTTPS: "1",
  RG_SMOKE: process.argv.includes("--smoke") ? "1" : "0",
  TEST_FORECAST: "1",
  TEST_ROADS: "1",
  NEXT_TELEMETRY_DISABLED: "1",
};
let server;
await pool.query("CREATE DATABASE " + database);
try {
  execFileSync(process.execPath, ["deployment/scripts/manage.js", "seed"], { env });
  server = fork("backend/src/server.js", ["--secure"], { env, silent: true });
  server.stdout.resume();
  server.stderr.pipe(process.stderr);
  const [port] = await Promise.race([
    once(server, "message"),
    once(server, "exit").then(() => {
      throw Error("HTTPS server exited");
    }),
  ]);
  assert.equal(port, 3443);
  await new Promise((resolve, reject) => {
    get(
      "https://127.0.0.1:3443/api/health/ready",
      { ca: readFileSync(".local/tls/server.crt") },
      (r) => {
        r.resume();
        if (r.statusCode === 200 && r.socket.authorized) resolve();
        else reject(Error("TLS readiness failed"));
      },
    ).on("error", reject);
  });
  console.log("TLS chain and IP verified against local test certificate");
  for (const file of process.argv.includes("--render")
    ? ["render-load"]
    : ["disconnect", "accounts", "reliability", "browser", "bilingual"]) {
    const child = fork((file === "render-load" ? "tests/performance/" : "tests/e2e/") + file + ".js", [], {
      env: { ...env, NODE_EXTRA_CA_CERTS: ".local/tls/server.crt" },
    });
    const [code] = await once(child, "exit");
    assert.equal(code, 0, file);
  }
} finally {
  if (server && server.exitCode === null) {
    const stopped = once(server, "exit");
    server.kill();
    await stopped;
  }
  await pool.query("DROP DATABASE " + database + " WITH (FORCE)");
  await pool.end();
}
