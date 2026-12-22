import test from "node:test";
import assert from "node:assert/strict";
import { fork, execFileSync } from "node:child_process";
import { once } from "node:events";
import { io } from "socket.io-client";
import { pool, hash } from "../apps/api/db.js";
import pg from "pg";
import { roles } from "../packages/contracts/index.js";

test("PostGIS dispatch and recovery", { timeout: 60000 }, async (t) => {
  const name = "rg_test_" + crypto.randomUUID().replaceAll("-", "");
  const env = {
    ...process.env,
    POSTGRES_DB: name,
    API_PORT: "0",
    DEMO_PASSWORD: crypto.randomUUID(),
  };
  await pool.query("CREATE DATABASE " + name);
  let server, url;
  const sockets = [];
  t.after(async () => {
    for (const s of sockets) s.disconnect();
    server?.kill();
    await pool.query("DROP DATABASE " + name + " WITH (FORCE)");
    await pool.end();
  });
  const seed = () =>
    execFileSync(process.execPath, ["scripts/manage.js", "seed"], { env });
  seed();
  seed();
  const alternate = new pg.Client({
    host: "127.0.0.1",
    database: name,
    user: env.POSTGRES_USER,
    password: env.POSTGRES_PASSWORD,
  });
  await alternate.connect();
  try {
    for (const role of ["citizen", "driver"])
      await alternate.query(
        "INSERT INTO users(email,role,password_hash) VALUES($1,$2,$3)",
        [
          "other" + role + "@rescuegrid.test",
          role,
          await hash(env.DEMO_PASSWORD),
        ],
      );
  } finally {
    await alternate.end();
  }
  async function start() {
    server = fork("apps/api/index.js", [], { env, silent: true });
    server.stderr.pipe(process.stderr);
    const [port] = await once(server, "message", {
      signal: AbortSignal.timeout(12000),
    });
    url = "http://127.0.0.1:" + port;
  }
  await start();
  const tokens = {};
  async function call(role, path, body, status = 200) {
    const r = await fetch(url + path, {
      method: body ? "POST" : "GET",
      headers: {
        authorization: "Bearer " + tokens[role],
        "content-type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    assert.equal(r.status, status, path);
    if (status !== 204) return r.json();
  }
  const dash = (r) => call(r, "/dashboard/" + r);
  await t.test("Readiness and dashboard boundaries", async () => {
    const health = await call(null, "/health/ready");
    assert.equal(health.redis, "PONG");
    assert.ok(health.postgis);
    await call(null, "/dashboard/citizen", null, 401);
    await call(
      null,
      "/login",
      { email: "driver@rescuegrid.test", password: "wrong" },
      401,
    );
    for (const r of Object.keys(roles)) {
      tokens[r] = (
        await call(null, "/login", {
          email: r + "@rescuegrid.test",
          password: env.DEMO_PASSWORD,
        })
      ).token;
      await dash(r);
      await call(
        r,
        "/dashboard/" + (r === "driver" ? "citizen" : "driver"),
        null,
        403,
      );
    }
    for (const r of ["othercitizen", "otherdriver"])
      tokens[r] = (
        await call(null, "/login", {
          email: r + "@rescuegrid.test",
          password: env.DEMO_PASSWORD,
        })
      ).token;
  });
  for (const role of ["dispatcher", "driver", "citizen"]) {
    const socket = io(url, { auth: { token: tokens[role] } });
    sockets.push(socket);
    await once(socket, "connect", { signal: AbortSignal.timeout(4000) });
  }
  const update = (i) =>
    once(sockets[i], "refresh", { signal: AbortSignal.timeout(4000) });
  const body = {
    requestId: crypto.randomUUID(),
    category: "Injury",
    casualties: 2,
    landmark: "Canal Road",
  };
  const submit = () => call("citizen", "/reports", body);
  let id, other;
  await t.test("Report validation, idempotency and live queue", async () => {
    await call("citizen", "/reports", {}, 400);
    await call("driver", "/reports", body, 403);
    const pending = update(0);
    const [a, b] = await Promise.all([submit(), submit()]);
    assert.equal(a.id, b.id);
    id = a.id;
    await pending;
    assert.equal((await dash("dispatcher")).incidents.length, 1);
    assert.equal((await dash("driver")).incidents.length, 0);
    assert.deepEqual(
      (await call("othercitizen", "/dashboard/citizen")).incidents,
      [],
    );
    body.requestId = crypto.randomUUID();
    other = (await submit()).id;
  });
  await t.test("Guest link privacy, verification and shift gates", async () => {
    const key = crypto.randomUUID().replaceAll("-", "").repeat(2);
    const guest = {
      ...body,
      key,
      requestId: crypto.randomUUID(),
      point: [73.1, 31.41],
    };
    await call(null, "/guest/reports", { ...guest, point: [0, 0] }, 400);
    const receipt = await call(null, "/guest/reports", guest);
    assert.deepEqual(await call(null, "/guest/reports", guest), receipt);
    assert.deepEqual(await call(null, "/guest/track", { key }), receipt);
    await call(null, "/guest/track", { key: "a".repeat(64) }, 404);
    await call(null, "/guest/reports", { ...guest, key: "a".repeat(64) }, 409);
    assert.equal((await dash("citizen")).incidents.length, 2);
    await call("citizen", "/incidents/" + id + "/verify", {}, 403);
    const reserve = () =>
      call(
        "dispatcher",
        "/incidents/" + id + "/assign",
        { vehicle: "RG-01" },
        409,
      );
    await reserve();
    for (const ref of [id, other, receipt.id])
      await call("dispatcher", "/incidents/" + ref + "/verify", {});
    assert.equal(
      (await call(null, "/guest/track", { key })).status,
      "Verified",
    );
    await reserve();
    const pos = { point: [73.07, 31.42] };
    await call("citizen", "/shift/start", pos, 403);
    await call("driver", "/shift/start", pos);
    await call("driver", "/shift/start", pos, 409);
    await call("driver", "/shift/move", { point: [73.08, 31.43] });
    assert.equal((await dash("dispatcher")).fleet[0].lng, 73.08);
  });
  await t.test(
    "Two competing reservations and scoped acknowledgement",
    async () => {
      const assign = (i) =>
        fetch(url + "/incidents/" + i + "/assign", {
          method: "POST",
          headers: {
            authorization: "Bearer " + tokens.dispatcher,
            "content-type": "application/json",
          },
          body: JSON.stringify({ vehicle: "RG-01" }),
        });
      const pending = update(1);
      const responses = await Promise.all([assign(id), assign(other)]);
      assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
      await pending;
      await call("driver", "/shift/end", {}, 409);
      const missions = (await dash("driver")).incidents;
      assert.equal(missions.length, 1);
      id = missions[0].id;
      const path = "/incidents/" + id + "/acknowledge";
      await call("citizen", path, {}, 403);
      await call("otherdriver", path, {}, 403);
      const changed = update(2);
      await call("driver", path, {});
      await changed;
      assert.equal(
        (await dash("citizen")).incidents.find((i) => i.id === id).status,
        "Acknowledged",
      );
    },
  );
  await t.test(
    "API restart, persistent state, release and logout",
    async () => {
      sockets.forEach((s) => s.disconnect());
      server.kill();
      await once(server, "exit");
      seed();
      await start();
      assert.equal((await dash("driver")).incidents[0].status, "Acknowledged");
      await call("dispatcher", "/incidents/" + id + "/close", {});
      assert.equal((await dash("dispatcher")).fleet.length, 1);
      await call("driver", "/shift/end", {});
      assert.equal((await dash("dispatcher")).fleet[0].lng, null);
      await call("driver", "/logout", {}, 204);
      await call("driver", "/dashboard/driver", null, 401);
    },
  );
});
