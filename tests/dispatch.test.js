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
    await alternate.end();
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
  for (const role of ["citizen", "driver"])
    await alternate.query(
      "INSERT INTO users(email,role,password_hash) VALUES($1,$2,$3)",
      [
        "other" + role + "@rescuegrid.test",
        role,
        await hash(env.DEMO_PASSWORD),
      ],
    );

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
    const shift = (await dash("driver")).fleet[0].shift;
    const gps = {
      shift,
      point: [73.12, 31.42],
      accuracy: 8,
      sampledAt: Date.now(),
    };
    await call("driver", "/shift/move", gps);
    await call("driver", "/shift/move", gps, 409);
    assert.equal((await dash("dispatcher")).fleet[0].gps, true);
    await alternate.query(
      "UPDATE vehicles SET located_at=now()-interval '35 seconds'",
    );
    assert.equal((await dash("dispatcher")).fleet[0].state, "Stale");
    await reserve();
    await call("driver", "/shift/move", pos);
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
          body: JSON.stringify({ vehicle: "RG-01", reason: "Test assignment" }),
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
    "Restart, referral expiry, decline, acceptance, handover and release",
    async () => {
      sockets.forEach((s) => s.disconnect());
      server.kill();
      await once(server, "exit");
      seed();
      await start();
      assert.equal((await dash("driver")).incidents[0].status, "Acknowledged");
      const move = (role, action, data = {}, code = 200) =>
        call(role, "/missions/" + id + "/" + action, data, code);
      await move("otherdriver", "depart", {}, 403);
      await move("driver", "scene", {}, 409);
      await move("driver", "depart");
      await move("driver", "scene");
      const hospital = async () => (await dash("hospital")).hospitals[0];
      const target = { hospital: (await hospital()).id, resource: "icu" };
      const capacity = { beds: 3, icu: 1, ventilators: 2, revision: 0 };
      await call("citizen", "/capacity", capacity, 403);
      await call("hospital", "/capacity", capacity);
      await call("hospital", "/capacity", capacity, 409);
      await move("paramedic", "refer", target);
      const request = async () => ({
        referral: (await dash("hospital")).incidents[0].referral,
      });
      const first = await request();
      await move("driver", "transport", first, 409);
      await move("hospital", "decline", { ...first, reason: "Test closure" });
      await move("paramedic", "refer", target);
      const second = await request();
      await move("hospital", "accept", first, 409);
      await alternate.query(
        "UPDATE hospitals SET updated_at=now()-interval '20 minutes'",
      );
      await move("hospital", "accept", second, 409);
      await call("hospital", "/capacity", { ...capacity, revision: 1 });
      await move("hospital", "accept", second);
      assert.equal((await hospital()).icu, 0);
      await alternate.query(
        "UPDATE referrals SET expires_at=now()-interval '1 second' WHERE status='Accepted'",
      );
      await move("driver", "transport", second, 409);
      for (let n = 0; n < 65 && (await hospital()).icu === 0; n++)
        await new Promise((resolve) => globalThis.setTimeout(resolve, 100));
      assert.equal((await hospital()).icu, 1);
      await move("paramedic", "refer", target);
      const last = await request();
      await move("hospital", "accept", last);
      await move("driver", "transport", last);
      await move("driver", "arrive");
      await move("paramedic", "handover", { ...last, reference: "SIM-123" });
      await move("driver", "ready", {}, 409);
      await move("hospital", "receive", last);
      await move("driver", "ready");
      const history = (await dash("citizen")).incidents.find(
        (item) => item.id === id,
      ).timeline;
      assert.equal(history.at(-1).status, "Closed");
      assert.ok(history.every((event) => event.detail === null));
      assert.ok(
        (await dash("admin")).audit.some(
          (event) => event.action === "Capacity published",
        ),
      );
      assert.equal((await hospital()).icu, 0);
      assert.equal((await dash("dispatcher")).fleet.length, 2);
      await call("driver", "/shift/end", {});
      assert.equal((await dash("dispatcher")).fleet[0].lng, null);
      await call("driver", "/logout", {}, 204);
      await call("driver", "/dashboard/driver", null, 401);
    },
  );

  await t.test(
    "Concurrent approvals cannot consume the same remaining slot",
    async () => {
      const manager = (await dash("hospital")).hospitals[0];
      await call("hospital", "/capacity", {
        revision: manager.revision,
        beds: 1,
        icu: 0,
        ventilators: 0,
      });
      const refs = [];
      for (const driver of ["driver", "otherdriver"]) {
        const actor = (
          await alternate.query("SELECT id FROM users WHERE email=$1", [
            driver + "@rescuegrid.test",
          ])
        ).rows[0].id;
        if (driver === "otherdriver")
          await alternate.query(
            "INSERT INTO vehicles(code,driver) VALUES('RG-02',$1)",
            [actor],
          );
        const unit = driver === "driver" ? "RG-01" : "RG-02";
        const incident = (
          await alternate.query(
            "INSERT INTO incidents(status) VALUES('Referral pending') RETURNING id",
          )
        ).rows[0].id;
        await alternate.query(
          "INSERT INTO reports(id,citizen,incident,category,landmark,location,casualties) SELECT $1,id,$2,'Injury','Test',ST_SetSRID(ST_MakePoint(73.1,31.4),4326),1 FROM users WHERE role='citizen' ORDER BY id LIMIT 1",
          [crypto.randomUUID(), incident],
        );
        await alternate.query(
          "INSERT INTO assignments(incident,vehicle,dispatcher) SELECT $1,$2,id FROM users WHERE role='dispatcher'",
          [incident, unit],
        );
        const referral = (
          await alternate.query(
            "INSERT INTO referrals(incident,hospital,resource,requested_by,status,expires_at) SELECT $1,$2,'beds',id,'Pending',now()+interval '10 minutes' FROM users WHERE email='paramedic@rescuegrid.test' RETURNING id",
            [incident, manager.id],
          )
        ).rows[0].id;
        refs.push({ incident, referral });
      }
      const responses = await Promise.all(
        refs.map(({ incident, referral }) =>
          fetch(url + "/missions/" + incident + "/accept", {
            method: "POST",
            headers: {
              authorization: "Bearer " + tokens.hospital,
              "content-type": "application/json",
            },
            body: JSON.stringify({ referral }),
          }),
        ),
      );
      assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
      assert.equal((await dash("hospital")).hospitals[0].beds, 0);
    },
  );

  await t.test(
    "Registry, filtering, OSRM ranking, override audit and destinations",
    async () => {
      const registration = {
        kind: "unit",
        code: "RG-30",
        equipment: ["extrication"],
        skills: ["rescue"],
      };
      await call("citizen", "/registry", registration, 403);
      const { accounts } = await call("admin", "/registry", registration);
      await call("admin", "/registry", registration, 409);
      const result = await call("admin", "/registry", {
        kind: "hospital",
        name: "Test North",
        base: "Clock Tower",
      });
      const sign = async (email) =>
        (await call(null, "/login", { email, password: env.DEMO_PASSWORD }))
          .token;
      tokens.extra = await sign(accounts[0]);
      tokens.crew = await sign(accounts[1]);
      tokens.north = await sign(result.accounts[0]);
      tokens.backup = await sign("driver-rg-20@rescuegrid.test");
      const north = (await call("north", "/dashboard/hospital")).hospitals[0];
      await call("north", "/capacity", {
        beds: 2,
        icu: 2,
        ventilators: 0,
        revision: north.revision,
      });
      await call("extra", "/shift/start", { point: [73.079, 31.418] });
      await call("backup", "/shift/start", { point: [73.11, 31.407] });
      const report = async (needs) => {
        const { id } = await call("citizen", "/reports", {
          ...body,
          requestId: crypto.randomUUID(),
          point: [73.13, 31.43],
        });
        await call("dispatcher", "/incidents/" + id + "/verify", { needs });
        return id;
      };
      const restricted = await report(["monitor", "advanced"]);
      const filtered = await call("dispatcher", "/plans/" + restricted);
      assert.ok(
        filtered
          .find((v) => v.name === "RG-30")
          .blocked.includes("Missing monitor"),
      );
      await call(
        "dispatcher",
        "/incidents/" + restricted + "/assign",
        { vehicle: "RG-30", reason: "Cannot bypass" },
        409,
      );
      const ref = await report(["rescue", "extrication"]);
      const plan = await call("dispatcher", "/plans/" + ref);
      assert.equal(plan.filter((v) => !v.blocked.length).length, 2);
      if (process.env.TEST_ROADS) {
        assert.ok(
          plan[0].trip.seconds > 0 &&
            plan[0].trip.seconds <= plan[1].trip.seconds,
        );
        assert.ok(plan[0].trip.line.length > 1);
      }
      const vehicle = plan[1].name;
      const endpoint = "/incidents/" + ref + "/assign";
      await call("dispatcher", endpoint, { vehicle }, 409);
      await call("dispatcher", endpoint, {
        vehicle,
        reason: "Preserve local coverage",
      });
      const decision = (
        await alternate.query(
          "SELECT decision FROM assignments WHERE incident=$1",
          [ref],
        )
      ).rows[0].decision;
      assert.equal(decision.reason, "Preserve local coverage");
      await call("citizen", "/plans/" + ref, null, 403);
      const options = await call(
        "dispatcher",
        "/plans/" + ref + "?resource=icu",
      );
      assert.equal(options[0].name, "Test North");
      if (process.env.TEST_ROADS) assert.ok(options[0].trip.seconds > 0);
      assert.ok(options.slice(1).every((h) => h.blocked.length));
    },
  );
});
