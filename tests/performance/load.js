import { fork, execFileSync } from "node:child_process";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { performance } from "node:perf_hooks";
import { io } from "socket.io-client";
import pg from "pg";
import { pool, hash } from "../../backend/src/config/db.js";
import assert from "node:assert/strict";

const database = "rg_load_" + crypto.randomUUID().replaceAll("-", "");
const env = {
  ...process.env,
  POSTGRES_DB: database,
  API_PORT: "0",
  DEMO_PASSWORD: crypto.randomUUID(),
};
const rounds = process.argv.includes("--smoke") ? 3 : 180;
const units = Array.from({ length: 50 }, (_, i) => ({
  code: "RG-" + (100 + i),
  email: "load" + i + "@rescuegrid.test",
}));
const db = new pg.Client({
  host: "127.0.0.1",
  database,
  user: env.POSTGRES_USER,
  password: env.POSTGRES_PASSWORD,
});
let server, socket, url;
async function request(path, body, token) {
  const r = await fetch(url + path, {
    method: body ? "POST" : "GET",
    signal: AbortSignal.timeout(4000),
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  assert.equal(r.status, 200, path);
  return r.status === 204 ? null : r.json();
}
const login = async (email) =>
  (await request("/login", { email, password: env.DEMO_PASSWORD })).token;
await pool.query("CREATE DATABASE " + database);
try {
  execFileSync(process.execPath, ["deployment/scripts/manage.js", "seed"], { env });
  await db.connect();
  const password = await hash(env.DEMO_PASSWORD);
  for (const u of units)
    await db.query(
      "WITH d AS (INSERT INTO users(email,role,password_hash) VALUES($1,'driver',$2) RETURNING id) INSERT INTO vehicles(code,driver,on_duty) SELECT $3,id,false FROM d",
      [u.email, password, u.code],
    );
  server = fork("backend/src/server.js", [], { env, silent: true });
  server.stdout.resume();
  server.stderr.resume();
  const [port] = await once(server, "message", {
    signal: AbortSignal.timeout(20000),
  });
  url = "http://127.0.0.1:" + port;
  const dispatch = await login("dispatcher@rescuegrid.test");
  for (const u of units) {
    u.token = await login(u.email);
    u.shift = (
      await request("/shift/start", { point: [73.08, 31.42] }, u.token)
    ).fleet[0].shift;
  }
  socket = io(url, { auth: { token: dispatch } });
  await once(socket, "connect", { signal: AbortSignal.timeout(5000) });
  const delays = [],
    pending = new Map();
  let errors = 0,
    reads = 0;
  socket.on("refresh", async () => {
    try {
      const snapshot = await request("/dashboard/dispatcher", null, dispatch);
      reads++;
      for (const unit of snapshot.fleet) {
        const update = pending.get(unit.code);
        if (update && Date.parse(unit.located_at) === update.sampledAt) {
          delays.push(performance.now() - update.start);
          pending.delete(unit.code);
        }
      }
    } catch {
      errors++;
    }
  });
  const start = performance.now();
  for (let i = 0; i < rounds; i++) {
    await Promise.all(
      units.map(async (u, j) => {
        const sampledAt = Date.now();
        pending.set(u.code, { sampledAt, start: performance.now() });
        try {
          await request(
            "/shift/move",
            {
              sampledAt,
              accuracy: 5,
              shift: u.shift,
              point: [73.08 + j * 0.0002, 31.42 + i * 0.00001],
            },
            u.token,
          );
        } catch {
          errors++;
        }
      }),
    );
    await wait(Math.max(0, start + (i + 1) * 5000 - performance.now()));
    if (i % 12 === 11)
      console.log(
        "Minutes",
        (i + 1) / 12,
        "delivered",
        delays.length,
        "errors",
        errors,
      );
  }
  delays.sort((a, b) => a - b);
  const p95 = delays[Math.ceil(0.95 * delays.length) - 1];
  console.log({
    rounds,
    vehicles: units.length,
    delivered: delays.length,
    errors,
    reads,
    p95,
    max: delays.at(-1),
  });
  assert.equal(errors, 0);
  assert.equal(delays.length, units.length * rounds);
  assert.ok(p95 < 2000);
} finally {
  socket?.disconnect();
  if (server?.connected) server.kill();
  await db.end();
  await pool.query("DROP DATABASE " + database + " WITH (FORCE)");
  await pool.end();
}
