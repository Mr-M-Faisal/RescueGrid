import { setTimeout } from "node:timers";
import test from "node:test";
import ExcelJS from "exceljs";
import assert from "node:assert/strict";
import { fork, execFileSync } from "node:child_process";
import { once } from "node:events";
import { io } from "socket.io-client";
import { pool, hash } from "../../backend/src/config/db.js";
import pg from "pg";
import { pairsFor } from "../../simulation/experiments/experiments.js";
import { roles } from "../../shared/contracts/index.js";

// The extended suite also cold-starts Python, trains a forecast and restarts
// the API. Keep individual freshness and delivery deadlines unchanged.
const dispatchDeadline = process.env.TEST_FORECAST ? 300000 : 120000;
test("PostGIS dispatch and recovery", { timeout: dispatchDeadline }, async (t) => {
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
    execFileSync(process.execPath, ["deployment/scripts/manage.js", "seed"], { env });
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
    server = fork("backend/src/server.js", [], { env, silent: true });
    server.stderr.pipe(process.stderr);
    server.stdout.resume();
    const controller = new AbortController();
    const earlyExit = () => controller.abort();
    server.once("exit", earlyExit);
    const [port] = await once(server, "message", {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]),
    });
    server.off("exit", earlyExit);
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
  await t.test("API privacy, origin and invalid payload handling", async () => {
    const path = url + "/dashboard/citizen";
    const response = await fetch(path, {
      headers: { origin: "https://outside.invalid" },
    });
    assert.equal(response.status, 403);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.has("x-powered-by"), false);
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
    const invalid = await fetch(url + "/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{",
    });
    assert.equal(invalid.status, 400);
    assert.deepEqual(await invalid.json(), { error: "Invalid fields" });
  });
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
      const invalidScheme = await fetch(url + "/dashboard/" + r, {
        headers: { authorization: "Basic " + tokens[r] },
      });
      assert.equal(invalidScheme.status, 401);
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
  await t.test("Forecast role boundaries and invalid input", async () => {
    for (const role of ["driver", "citizen", "paramedic", "hospital"])
      await call(role, "/demand", null, 403);
    await call("dispatcher", "/demand", {}, 403);
    await call(
      "admin",
      "/demand",
      { seed: -1, requestId: crypto.randomUUID() },
      400,
    );
    await call(
      "admin",
      "/demand",
      { seed: 10, requestId: crypto.randomUUID(), counts: [2] },
      400,
    );
    await call("dispatcher", "/demand/1", null, 404);
  });
  await t.test(
    "Seeded forecasts, transactional retries and matched held-out errors",
    { skip: !process.env.TEST_FORECAST },
    async () => {
      const body = { seed: 42, requestId: crypto.randomUUID() };
      const event = once(sockets[0], "forecast", {
        signal: AbortSignal.timeout(65000),
      });
      const before = (await dash("dispatcher")).incidents.length;
      const [first, duplicate] = await Promise.all([
        call("admin", "/demand", body),
        call("admin", "/demand", body),
      ]);
      assert.deepEqual(await event, [first.id]);
      assert.deepEqual(first, duplicate);
      assert.deepEqual(first, await call("admin", "/demand", body));
      await call("admin", "/demand", { ...body, seed: 2 }, 409);
      assert.equal((await call("dispatcher", "/demand")).length, 1);
      assert.equal(
        (
          await alternate.query(
            "SELECT count(*) FROM audit_log WHERE action='Trained demand models'",
          )
        ).rows[0].count,
        "1",
      );
      assert.deepEqual(first, await call("dispatcher", "/demand/" + first.id));
      const repeated = await call("admin", "/demand", {
        ...body,
        requestId: crypto.randomUUID(),
      });
      assert.deepEqual(first.snapshot, repeated.snapshot);
      assert.equal(first.snapshot.zones.length, 10);
      for (const zone of first.snapshot.zones) {
        assert.equal(
          zone.winner,
          zone.validation.average <= zone.validation.boost
            ? "average"
            : "boost",
        );
        for (const method of ["average", "boost"]) {
          const predicted = zone.estimates[method];
          assert.equal(predicted.length, 169);
          assert.ok(predicted.every((x) => Number.isFinite(x) && x >= 0));
          const error =
            zone.counts
              .slice(-168)
              .reduce(
                (total, count, i) => total + Math.abs(count - predicted[i]),
                0,
              ) / 168;
          assert.ok(Math.abs(error - zone.test[method]) < 0.000051);
        }
      }
      assert.equal((await dash("dispatcher")).incidents.length, before);
    },
  );
  await t.test("Standby registry and planning role boundaries", async () => {
    await call("citizen", "/standby", null, 403);
    await call("admin", "/standby/preview", {}, 403);
    await call("dispatcher", "/standby/study", {}, 403);
    await call("dispatcher", "/standby/site", {}, 403);
    await call(
      "admin",
      "/standby/site",
      { name: "Outside", lng: 74, lat: 31.42 },
      400,
    );
    const site = await call("admin", "/standby/site", {
      name: "Test post",
      lng: 73.091,
      lat: 31.411,
    });
    await call("admin", "/standby/site", { id: site.id, enabled: false });
    assert.equal(
      (await call("dispatcher", "/standby")).sites.at(-1).enabled,
      false,
    );
  });
  await t.test(
    "Coverage, stale plans, driver control and matched policy study",
    { skip: !(process.env.TEST_ROADS && process.env.TEST_FORECAST) },
    async () => {
      const forecast = 1;
      const input = { forecast, target: 6, fixed: { "RG-01": 2 } };
      const request = (input) => call("dispatcher", "/standby/preview", input);
      const decide = (input, plan, action = "approve") => ({
        requestId: crypto.randomUUID(),
        input,
        action,
        token: plan.token,
      });
      const submit = (b, status) =>
        call("dispatcher", "/standby/decision", b, status);
      const none = await request({ forecast, target: 6 });
      assert.equal(none.feasible, false);
      assert.equal(none.before.gaps.length, 10);
      await submit(decide({ forecast, target: 6 }, none), 409);
      await call("driver", "/shift/start", { point: [73.079, 31.418] });
      const p = await request(input);
      assert.equal(p.moves[0].site, 2);
      await submit(decide(input, p, "reject"));
      assert.equal((await dash("driver")).fleet[0].standby, null);
      await call("driver", "/shift/move", { point: [73.11, 31.407] });
      await submit(decide(input, p), 409);
      const next = await request(input);
      const body = decide(input, next);
      await submit(body);
      await submit(body);
      const unit = (await dash("driver")).fleet[0];
      assert.equal(unit.lng, 73.11);
      assert.equal(unit.standby, "Central station");
      await call("admin", "/standby/site", { id: 2, enabled: false }, 409);
      const arrival = { order: unit.standby_id, outcome: "arrived" };
      await call("otherdriver", "/relocation", arrival, 404);
      await call("driver", "/relocation", arrival);
      await call("driver", "/relocation", arrival);
      assert.equal((await dash("driver")).fleet[0].lng, 73.108);
      const again = { forecast, target: 6, fixed: { "RG-01": 3 } };
      await submit(decide(again, await request(again)));
      await call("driver", "/relocation", {
        order: (await dash("driver")).fleet[0].standby_id,
        outcome: "declined",
      });
      await call("driver", "/shift/end", {});
      const studyInput = { forecast, requestId: crypto.randomUUID() };
      const result = await call("admin", "/standby/study", studyInput);
      assert.equal(
        (await call("admin", "/standby/study", studyInput)).id,
        result.id,
      );
      assert.deepEqual(
        await call("dispatcher", "/standby/study/" + result.id),
        result,
      );
      assert.equal(result.results.runs.length, 20);
      for (const r of result.results.runs) {
        for (const k of ["A", "B", "C", "D"])
          assert.equal(
            r[k].byZone.reduce((n, z) => n + z.total, 0),
            500,
          );
        assert.equal(r.C.moves.length, 0);
        for (const u of [1, 2, 3, 4])
          assert.ok(r.D.moves.filter((m) => m.unit === u).length <= 2);
        assert.ok(r.D.moves.every((m) => m.minute % 30 === 0));
      }
      assert.ok(
        result.results.metrics.every(
          (m) =>
            m.low <= m.high &&
            Math.abs(m.values[3] - m.values[2] - m.difference) < 1e-8,
        ),
      );
      assert.equal((await dash("dispatcher")).incidents.length, 0);
    },
  );
  const update = (i) =>
    once(sockets[i], "refresh", { signal: AbortSignal.timeout(4000) });
  const body = {
    requestId: crypto.randomUUID(),
    category: "Injury",
    casualties: 1,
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
      const eventId = missions[0].timeline.at(-1).id;
      const path = "/incidents/" + id + "/acknowledge";
      await call("citizen", path, {}, 403);
      await call("otherdriver", path, {}, 403);
      const changed = update(2);
      await call("driver", path, { assignment: missions[0].assignment });
      await changed;
      const events = "/dashboard/driver?sinceEvent=" + eventId;
      const replay = await call("driver", events);
      assert.deepEqual(replay.missedEvents, [
        { incident: id, id: replay.incidents[0].timeline.at(-1).id },
      ]);
      assert.deepEqual((await call("otherdriver", events)).missedEvents, []);
      assert.deepEqual(
        (
          await call(
            "driver",
            "/dashboard/driver?sinceEvent=" + replay.missedEvents[0].id,
          )
        ).missedEvents,
        [],
      );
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
      const restored = (await dash("driver")).incidents[0];
      assert.equal(restored.status, "Acknowledged");
      assert.ok(
        (await dash("driver")).notifications.some(
          (n) => n.incident === id && n.kind === "New mission",
        ),
      );
      const move = (role, action, data = {}, code = 200) =>
        call(
          role,
          "/missions/" + id + "/" + action,
          role === "driver"
            ? { assignment: restored.assignment, ...data }
            : data,
          code,
        );
      await move("otherdriver", "depart", {}, 403);
      await move("driver", "scene", {}, 409);
      await move("driver", "depart");
      await move("driver", "scene");
      const hospital = async () => (await dash("hospital")).hospitals[0];
      const target = { hospital: (await hospital()).id, resource: "icu" };
      const capacity = { beds: 3, icu: 1, ventilators: 2, revision: 0 };
      const confirm = "/capacity/" + target.hospital + "/request";
      await call("citizen", confirm, { revision: 0 }, 403);
      await alternate.query(
        "UPDATE hospitals SET updated_at=now()-interval '16 minutes' WHERE id=$1",
        [target.hospital],
      );
      for (const role of ["dispatcher", "paramedic"])
        await call(role, confirm, { revision: 0 }, 204);
      const confirmations = async () =>
        (await dash("hospital")).notifications.filter(
          (n) => n.kind === "Confirm hospital capacity",
        );
      assert.equal((await confirmations()).length, 1);
      await call("citizen", "/capacity", capacity, 403);
      await call("hospital", "/capacity", capacity);
      await call("hospital", "/capacity", capacity, 409);
      assert.equal((await confirmations()).length, 0);
      await call("dispatcher", confirm, { revision: 1 }, 409);
      await move("paramedic", "refer", target);
      const request = async () => ({
        referral: (await dash("hospital")).incidents[0].referral,
      });
      const first = await request();
      await move("driver", "transport", first, 409);
      await move("hospital", "decline", { ...first, reason: "Test closure" });
      const desk = await dash("dispatcher");
      assert.equal(desk.failures[0].id, first.referral);
      assert.equal(desk.failures[0].reason, "Test closure");
      assert.ok(desk.stations.length);
      assert.ok(Number.isFinite(desk.hospitals[0].lng));
      assert.ok(desk.hospitals[0].age_seconds >= 0);
      const review = "/referrals/" + first.referral + "/review";
      await call("hospital", review, {}, 403);
      await call("dispatcher", review, {});
      await call("dispatcher", review, {});
      assert.equal((await dash("dispatcher")).failures.length, 0);
      await call("hospital", "/capacity", {
        ...capacity,
        revision: 1,
        services: ["beds"],
      });
      await move("paramedic", "refer", target, 409);
      await call("hospital", "/capacity", {
        ...capacity,
        revision: 2,
        services: ["icu"],
      });
      await move("paramedic", "refer", target);
      const second = await request();
      await call("hospital", "/capacity", {
        ...capacity,
        revision: 3,
        services: [],
      });
      await move("hospital", "accept", second, 409);
      await call("hospital", "/capacity", {
        ...capacity,
        revision: 4,
        services: ["icu"],
      });
      await move("hospital", "accept", first, 409);
      await alternate.query(
        "UPDATE hospitals SET updated_at=now()-interval '20 minutes'",
      );
      await move("hospital", "accept", second, 409);
      await call("hospital", "/capacity", {
        ...capacity,
        revision: 5,
        services: ["beds", "icu", "ventilators"],
      });
      await move("hospital", "accept", second);
      assert.equal((await hospital()).icu, 0);
      await alternate.query(
        "UPDATE referrals SET expires_at=now()-interval '1 second' WHERE status='Accepted'",
      );
      await move("driver", "transport", second, 409);
      for (let n = 0; n < 65 && (await hospital()).icu === 0; n++)
        await new Promise((resolve) => globalThis.setTimeout(resolve, 100));
      assert.equal((await hospital()).icu, 1);
      assert.equal((await dash("dispatcher")).failures[0].status, "Expired");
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
    "Reversible witness links and independent casualty missions",
    async () => {
      const sign = async (name) =>
        (
          await call(null, "/login", {
            email: name + "@rescuegrid.test",
            password: env.DEMO_PASSWORD,
          })
        ).token;
      tokens.driver = await sign("driver");
      tokens.second = await sign("driver-rg-20");
      tokens.medic2 = await sign("paramedic-rg-20");
      const input = {
        ...body,
        category: "Road collision",
        point: [73.08, 31.42],
        casualties: 2,
      };
      const original = (
        await call("citizen", "/reports", {
          ...input,
          requestId: crypto.randomUUID(),
        })
      ).id;
      const key = crypto.randomUUID().replaceAll("-", "").repeat(2);
      const witness = (
        await call(null, "/guest/reports", {
          ...input,
          requestId: crypto.randomUUID(),
          key,
          point: [73.0802, 31.42],
        })
      ).id;
      const distant = (
        await call("citizen", "/reports", {
          ...input,
          requestId: crypto.randomUUID(),
          point: [73.13, 31.43],
        })
      ).id;
      const reviews = (await dash("dispatcher")).reviews;
      assert.ok(
        reviews.some((r) => r.original === original && r.witness === witness),
      );
      assert.ok(!reviews.some((r) => r.witness === distant));
      const link = { original, witness, decision: "merge" };
      await call("driver", "/reviews", link, 403);
      await call("dispatcher", "/reviews", { ...link, witness: distant }, 409);
      for (const decision of ["separate", "merge", "undo", "merge"])
        await call("dispatcher", "/reviews", { ...link, decision });
      await call("dispatcher", "/incidents/" + witness + "/verify", {}, 409);
      await call("dispatcher", "/incidents/" + original + "/verify", {});
      const slots = (await dash("dispatcher")).incidents
        .filter((i) => i.root === original)
        .sort((a, b) => a.slot - b.slot);
      assert.equal(slots.length, 2);
      assert.equal(slots[0].outstanding, 2);
      const track = () => call(null, "/guest/track", { key });
      assert.deepEqual(await track(), { id: witness, status: "Verified" });
      const people = [
        ["driver", "paramedic", "RG-01"],
        ["second", "medic2", "RG-20"],
      ];
      await call("driver", "/shift/start", { point: [73.11, 31.407] });
      let order;
      if (process.env.TEST_FORECAST && process.env.TEST_ROADS) {
        const input = { forecast: 1, target: 6, fixed: { "RG-01": 2 } };
        const plan = await call("dispatcher", "/standby/preview", input);
        await call("dispatcher", "/standby/decision", {
          requestId: crypto.randomUUID(),
          input,
          action: "approve",
          token: plan.token,
        });
        order = (await dash("driver")).fleet[0].standby_id;
        assert.ok(order);
      }
      await call("second", "/shift/start", { point: [73.12, 31.407] });
      await Promise.all(
        people.map(async ([driver, , vehicle], n) => {
          await call("dispatcher", "/incidents/" + slots[n].id + "/assign", {
            vehicle,
            reason: "Two crews required",
          });
          if (order && n === 0) {
            assert.equal((await dash(driver)).fleet[0].standby, null);
            await call(
              driver,
              "/relocation",
              { order, outcome: "arrived" },
              409,
            );
          }
          await call(driver, "/incidents/" + slots[n].id + "/acknowledge", {
            assignment: (await dash("dispatcher")).incidents.find(
              (i) => i.id === slots[n].id,
            ).assignment,
          });
        }),
      );
      if (process.env.TEST_ROADS) {
        const linked = await track();
        assert.equal(linked.id, witness);
        assert.ok(linked.eta > 0);
        assert.equal(linked.etaTarget, "Scene");
        assert.equal(linked.root, undefined);
        assert.equal(linked.vehicle, undefined);
        assert.equal(
          (await dash("citizen")).incidents.find((i) => i.id === original).eta,
          linked.eta,
        );
        await call("dispatcher", "/reviews", { ...link, decision: "undo" });
        assert.deepEqual(await track(), { id: witness, status: "Reported" });
        await call("dispatcher", "/reviews", link);
      }
      await call("driver", "/missions/" + slots[1].id + "/depart", {}, 403);
      for (const [n, [driver, medic]] of people.entries()) {
        const path = "/missions/" + slots[n].id + "/";
        const active = (await call(driver, "/dashboard/driver")).incidents.find(
          (i) => i.id === slots[n].id,
        );
        const command = { assignment: active.assignment };
        await call(driver, path + "depart", command);
        await call(driver, path + "scene", command);
        await call(medic, path + "noTransport", { reason: "Exercise only" });
        await call(driver, path + "ready", command);
        assert.equal(
          (await track()).status,
          n ? "Closed" : "Response in progress",
        );
        await call(driver, "/shift/end", {});
      }
      assert.equal(
        (await dash("citizen")).incidents.find((i) => i.id === original)
          .finished,
        2,
      );
    },
  );
  await t.test(
    "Reproducible isolated playback and disruption branches",
    { skip: !process.env.TEST_ROADS },
    async () => {
      const before = (await dash("dispatcher")).incidents.length;
      const drillPath = "/exercises/rehearsal?seed=42";
      await call("driver", drillPath, null, 403);
      await call("dispatcher", "/exercises/rehearsal?seed=-1", null, 400);
      const drill = await call("dispatcher", drillPath);
      assert.deepEqual(await call("admin", drillPath), drill);
      assert.equal(drill.branches.length, 2);
      for (const b of drill.branches) {
        assert.ok(b.first > 0 && b.second > 0);
        assert.deepEqual(b.frames[2].firstPoint, b.frames[3].firstPoint);
        assert.equal(b.frames[3].stale, true);
        assert.equal(b.frames[4].online, true);
        assert.equal(b.frames[5].beds, 0);
        assert.equal(
          b.frames.find((f) => f.event === "Bed reconfirmed").beds,
          1,
        );
        assert.equal(b.frames.at(-1).transportProgress, 100);
      }
      assert.deepEqual(
        drill.standby.map((r) => r.responses.map((c) => c.wait)),
        [
          [266, 223],
          [266, 332],
        ],
      );
      const config = {
        seed: 42,
        count: 500,
        fleet: 4,
        disruption: "none",
        start: 0,
        length: 500,
      };
      await call("citizen", "/exercises", config, 403);
      const run = await call("admin", "/exercises", config);
      const copy = await call("dispatcher", "/exercises", config);
      assert.deepEqual(copy.replay.frames, run.replay.frames);
      assert.equal(run.replay.frames.length, 500);

      for (const disruption of ["outage", "delay", "closure"]) {
        const branch = await call("admin", "/exercises", {
          ...config,
          disruption,
          start: 4,
          source: run.id,
        });
        assert.deepEqual(
          branch.replay.frames.slice(0, 4),
          run.replay.frames.slice(0, 4),
        );
        assert.notDeepEqual(branch.replay.frames, run.replay.frames);
      }
      assert.deepEqual(
        (await call("dispatcher", "/exercises/" + run.id)).replay,
        run.replay,
      );
      assert.equal((await dash("dispatcher")).incidents.length, before);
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
      await call("extra", "/shift/move", { point: [73.13, 31.43] });
      const restricted = await report(["monitor", "advanced"]);
      const filtered = await call("dispatcher", "/plans/" + restricted);
      assert.equal(filtered.find((r) => r.name === "RG-30").samePin, true);
      await call("extra", "/shift/move", { point: [73.079, 31.418] });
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
      if (process.env.TEST_FORECAST && process.env.TEST_ROADS) {
        const plan = await call("dispatcher", "/standby/preview", {
          forecast: 1,
          target: 6,
        });
        assert.ok(!plan.dispatch.some((d) => d.incident === restricted));
        assert.equal(
          new Set(plan.dispatch.map((d) => d.name)).size,
          plan.dispatch.length,
        );
        assert.ok(plan.dispatch.length > 0);
      }
      const review = () => call("dispatcher", "/plans/" + ref + "?impact=1");
      const initial = await review();
      assert.ok(initial.elapsed >= 0);
      if (process.env.TEST_ROADS) {
        assert.equal(initial.impact.baseline.length, 10);
        assert.equal(initial.impact.choices["RG-30"].after.length, 10);
        if (process.env.TEST_FORECAST)
          assert.ok(initial.forecast && initial.impact.balanced);
      }
      await call("backup", "/shift/move", { point: [73.11, 31.407] });
      await call(
        "dispatcher",
        "/incidents/" + ref + "/assign",
        { vehicle: "RG-30", reason: "Outdated preview", token: initial.token },
        409,
      );
      const latest = await review();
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
        token: latest.token,
        reason: "Preserve local coverage",
      });
      const decision = (
        await alternate.query(
          "SELECT decision FROM assignments WHERE incident=$1",
          [ref],
        )
      ).rows[0].decision;
      assert.equal(decision.reason, "Preserve local coverage");
      assert.equal(decision.review.source, "Single review");
      assert.ok(decision.review.elapsed >= 0);
      assert.equal(
        (await dash("dispatcher")).incidents.find((i) => i.id === ref)
          .dispatch_review.vehicle,
        vehicle,
      );
      assert.ok(
        !(await dash("citizen")).incidents.find((i) => i.id === ref)
          .dispatch_review,
      );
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
  await t.test(
    "Filtered snapshots, policy sensitivity, privacy and matching exports",
    async () => {
      for (const role of ["driver", "hospital", "citizen", "paramedic"])
        await call(role, "/analytics", null, 403);
      const create = (filters) => ({ requestId: crypto.randomUUID(), filters });
      await call("dispatcher", "/analytics", create({ zone: "unknown" }), 400);
      await call(
        "dispatcher",
        "/analytics",
        create({ from: "2026-02-02", to: "2026-02-01" }),
        400,
      );
      const blank = await call(
        "dispatcher",
        "/analytics",
        create({ from: "2100-01-01" }),
      );
      assert.equal(blank.snapshot[0].rows[0][1], 0);
      assert.equal(blank.snapshot[0].rows[3][1], null);
      const hasStudy = process.env.TEST_ROADS && process.env.TEST_FORECAST;
      const body = create(hasStudy ? { study: 1 } : {});
      const [report, retry] = await Promise.all([
        call("admin", "/analytics", body),
        call("admin", "/analytics", body),
      ]);
      assert.deepEqual(report, retry);
      const path = "/analytics/" + report.id;
      await call("dispatcher", path, null, 404);
      await call("dispatcher", path + "?format=pdf", null, 404);
      await call("admin", path + "?format=csv", null, 400);
      await call(
        "admin",
        "/analytics",
        { ...body, filters: { status: "Closed" } },
        409,
      );
      assert.equal((await call("admin", "/analytics")).reports.length, 1);
      const rows = (key) => report.snapshot.find((s) => s.name === key).rows;
      const history = rows("Incidents");
      assert.equal(
        history.length,
        (
          await alternate.query(
            "SELECT count(*)::int n FROM incidents WHERE merged_into IS NULL AND parent_id IS NULL",
          )
        ).rows[0].n,
      );
      assert.ok(history.some((r) => r[5] === 2 && r[8] != null));
      assert.ok(
        rows("Fleet").some((r) => r[1] >= 1 && r[5] > 0 && r[5] <= 100),
      );
      assert.ok(rows("Hospitals").some((r) => r[4] > 0 && r[6] > 0));
      assert.ok(
        !/tracking_hash|citizen|@rescuegrid|handover reference|\blng\b/i.test(
          JSON.stringify(report),
        ),
      );
      const sample = history.find((r) => r[4] === "Closed");
      const filters = {
        from: sample[1].slice(0, 10),
        to: sample[1].slice(0, 10),
        zone: sample[2],
        category: sample[3],
        status: sample[4],
      };
      const filtered = await call("dispatcher", "/analytics", create(filters));
      const match = filtered.snapshot.find((t) => t.name === "Incidents").rows;
      assert.ok(
        match.length &&
          match.every(
            (r) =>
              r[1].startsWith(filters.from) &&
              r[2] === filters.zone &&
              r[3] === filters.category &&
              r[4] === filters.status,
          ),
      );
      if (hasStudy) {
        assert.equal(rows("Paired runs").length, 80);
        const p = rows("Sensitivity").filter((r) => r[1] === "P90 s");
        assert.equal(p.length, 4);
        assert.ok(p.some((r) => r[2] !== p[0][2]));
        assert.equal(rows("Forecast").length, 10);
      }
      for (const format of ["pdf", "xlsx"]) {
        const response = await fetch(url + path + "?format=" + format, {
          headers: { authorization: "Bearer " + tokens.admin },
        });
        assert.equal(response.status, 200);
        assert.equal(response.headers.get("cache-control"), "no-store");
        const data = Buffer.from(await response.arrayBuffer());
        if (format === "pdf") {
          assert.equal(data.subarray(0, 5).toString(), "%PDF-");
          assert.ok(data.toString("latin1").includes("%%EOF"));
        } else {
          const book = new ExcelJS.Workbook();
          await book.xlsx.load(data);
          assert.equal(
            book.getWorksheet("Incidents").rowCount,
            history.length + 1,
          );
          assert.equal(
            book.getWorksheet("Overview").getCell("B2").value,
            history.length,
          );
          assert.equal(
            book.getWorksheet("Incidents").getCell("A2").value,
            history[0][0],
          );
        }
      }
      assert.deepEqual(await call("admin", path), report);
    },
  );
  await t.test(
    "Driver refusal, escalation, breakdown, scoped inbox and safe reassignment",
    async () => {
      const register = async (code) => {
        const { accounts } = await call("admin", "/registry", {
          kind: "unit",
          code,
          equipment: ["oxygen"],
          skills: ["basic"],
        });
        tokens[code] = (
          await call(null, "/login", {
            email: accounts[0],
            password: env.DEMO_PASSWORD,
          })
        ).token;
        await call(code, "/shift/start", { point: [73.079, 31.418] });
      };
      await register("RG-61");
      await register("RG-62");
      const { id } = await call("citizen", "/reports", {
        ...body,
        requestId: crypto.randomUUID(),
      });
      const path = "/incidents/" + id + "/";
      const current = async () =>
        (await dash("dispatcher")).incidents.find((r) => r.id === id);
      await call("dispatcher", path + "verify", {});
      const dispatch = (vehicle, replaces, status = 200) =>
        call(
          "dispatcher",
          path + "assign",
          { vehicle, reason: "Synthetic recovery", replaces },
          status,
        );
      await dispatch("RG-61");
      const first = (await current()).assignment;
      const contact = "/crew/" + id + "/contact";
      await call("RG-62", contact, { assignment: first }, 403);
      for (let i = 0; i < 2; i++)
        await call("RG-61", contact, { assignment: first }, 204);
      assert.equal(
        (await dash("dispatcher")).notifications.filter(
          (n) =>
            n.incident === id && n.kind === "Crew requests dispatcher contact",
        ).length,
        1,
      );
      const item = (
        await call("RG-61", "/dashboard/driver")
      ).notifications.find((n) => n.incident === id);
      assert.equal(item.kind, "New mission");
      const replayPath = "/dashboard/driver?after=" + (item.id - 1);
      for (let i = 0; i < 2; i++) {
        const snapshot = await call("RG-61", replayPath);
        assert.equal(
          snapshot.recovered.filter((n) => n.id === item.id).length,
          1,
        );
        assert.equal(snapshot.incidents.filter((m) => m.id === id).length, 1);
      }
      assert.ok(
        !(await call("RG-62", replayPath)).recovered.some(
          (n) => n.id === item.id,
        ),
      );
      assert.equal(
        (await call("RG-61", "/dashboard/driver?after=" + item.id)).recovered
          .length,
        0,
      );
      assert.equal(
        (
          await alternate.query(
            "SELECT decision->'review'->>'source' AS mode FROM assignments WHERE id=$1",
            [first],
          )
        ).rows[0].mode,
        "Manual dispatch",
      );
      const read = "/notifications/" + item.id + "/read";
      await call("RG-62", read, {}, 404);
      for (let i = 0; i < 2; i++) await call("RG-61", read, {}, 204);
      await alternate.query(
        "UPDATE assignments SET assigned_at=now()-interval '70 seconds' WHERE id=$1",
        [first],
      );
      const overdue = async () =>
        (await dash("dispatcher")).notifications.filter(
          (n) => n.incident === id && n.kind === "Acknowledgement overdue",
        );
      for (let i = 0; i < 12 && !(await overdue()).length; i++)
        await new Promise((resolve) => setTimeout(resolve, 400));
      assert.equal((await overdue()).length, 1);
      const recover = (actor, a, action, status = 200) =>
        call(
          actor,
          "/assignments/" + a + "/" + action,
          { reason: "Simulation only" },
          status,
        );
      await recover("RG-62", first, "decline", 403);
      await recover("RG-61", first, "release", 403);
      await recover("RG-61", first, "decline");
      await recover("RG-61", first, "decline");
      assert.equal((await current()).issue, "Declined");
      await call("RG-61", path + "acknowledge", { assignment: first }, 403);
      await recover("dispatcher", first, "release");
      await recover("dispatcher", first, "release");
      assert.equal((await current()).status, "Verified");
      assert.ok(
        !(await call("RG-61", "/dashboard/driver")).incidents.some(
          (i) => i.id === id,
        ),
      );
      await dispatch("RG-61", undefined, 409);
      await dispatch("RG-62", first);
      const second = (await current()).assignment;
      await call("RG-61", path + "acknowledge", { assignment: first }, 403);
      await call("RG-62", path + "acknowledge", { assignment: second });
      await call("RG-62", "/missions/" + id + "/depart", {
        assignment: second,
      });
      await recover("RG-62", second, "breakdown");
      await call(
        "RG-62",
        "/missions/" + id + "/scene",
        { assignment: second },
        409,
      );
      await recover("dispatcher", second, "release");
      assert.equal(
        (await call("RG-62", "/dashboard/driver")).fleet[0].on_duty,
        false,
      );
      await dispatch("RG-61", second);
      const third = (await current()).assignment;
      await call("RG-61", path + "acknowledge", { assignment: first }, 403);
      await call("RG-61", path + "acknowledge", { assignment: third });
      await call("RG-61", "/missions/" + id + "/depart", {}, 409);
      await call(
        "RG-61",
        "/missions/" + id + "/depart",
        { assignment: first },
        409,
      );
      assert.equal((await current()).status, "Acknowledged");
      assert.equal(
        (
          await alternate.query(
            "SELECT FROM assignments WHERE incident=$1 AND released_at IS NULL",
            [id],
          )
        ).rowCount,
        1,
      );
      assert.equal(
        (
          await alternate.query(
            "SELECT FROM assignments WHERE incident=$1 AND released_by IS NOT NULL",
            [id],
          )
        ).rowCount,
        2,
      );
    },
  );
  await t.test(
    "Labelled duplicate candidate precision and recall in isolated PostGIS",
    async (t) => {
      // Known links, metres of pin separation, report delay and matching category.
      const fixtures = [
        [true, 10, 10, true],
        [true, 149, 600, true],
        [true, 0, 75, true],
        [true, 180, 60, true],
        [true, 100, 620, true],
        [false, 42, 90, true],
        [false, 0, 10, false],
        [false, 152, 10, true],
        [false, 20, 601, true],
      ];
      const truth = new Map();
      for (const [i, [same, meters, seconds, category]] of fixtures.entries()) {
        const ids = [];
        for (const witness of [false, true]) {
          const {
            rows: [row],
          } = await alternate.query(
            "INSERT INTO incidents(created_at) VALUES('2020-01-01 00:00:00+00'::timestamptz+$1*interval '1 second') RETURNING id",
            [i * 3600 + (witness ? seconds : 0)],
          );
          ids.push(row.id);
          await alternate.query(
            `INSERT INTO reports(id,incident,citizen,category,landmark,location,casualties)
 SELECT $1,$2,id,$3,'Synthetic pair',ST_Project(ST_SetSRID(ST_MakePoint(73.09,31.42),4326)::geography,$4::float8,0::float8),1 FROM users WHERE role='citizen' ORDER BY id LIMIT 1`,
            [
              crypto.randomUUID(),
              row.id,
              witness && !category ? "Injury" : "Road collision",
              witness ? meters : 0,
            ],
          );
        }
        truth.set(ids[1], same);
      }
      const candidates = new Set(
        (
          await alternate.query(
            "SELECT witness FROM possible_duplicates WHERE witness=ANY($1::int[])",
            [[...truth.keys()]],
          )
        ).rows.map((r) => r.witness),
      );
      const tp = [...candidates].filter((id) => truth.get(id)).length;
      const precision = tp / candidates.size,
        recall = tp / [...truth.values()].filter(Boolean).length;
      assert.equal(precision, 0.75);
      assert.equal(recall, 0.6);
      t.diagnostic(
        "Nine labelled pairs. Precision " + precision + ", recall " + recall,
      );
    },
  );
  await t.test(
    "PostGIS matches all 1000 synthetic pair decisions",
    async () => {
      for (let seed = 7001; seed <= 7020; seed++) {
        const pairs = pairsFor(seed).map((p, idx) => ({ ...p, idx }));
        await alternate.query("BEGIN");
        try {
          await alternate.query(
            `WITH sample AS MATERIALIZED (
          SELECT *,500000+idx*2+side AS num FROM jsonb_to_recordset($1::jsonb)
          AS p(idx int,meters float8,delay int,category bool) CROSS JOIN generate_series(0,1) AS side
        ), added AS (
          INSERT INTO incidents(id,created_at)
          SELECT num,'2015-01-01 00:00:00+00'::timestamptz+(idx*3600+side*delay)*interval '1 second' FROM sample RETURNING id
        ) INSERT INTO reports(id,incident,citizen,category,landmark,location,casualties)
          SELECT gen_random_uuid(),a.id,(SELECT id FROM users WHERE role='citizen' ORDER BY id LIMIT 1),
          CASE WHEN side=1 AND NOT category THEN 'Injury' ELSE 'Road collision' END,'Synthetic pair',
          ST_Project(ST_SetSRID(ST_MakePoint(73.09,31.42),4326)::geography,side*meters,0::float8),1
          FROM added a JOIN sample s ON a.id=s.num`,
            [JSON.stringify(pairs)],
          );
          const { rows } = await alternate.query(
            "SELECT witness FROM possible_duplicates WHERE witness>=500000 ORDER BY witness",
          );
          assert.deepEqual(
            rows.map((r) => Number(r.witness)),
            pairs
              .filter((p) => p.category && p.meters <= 150 && p.delay <= 600)
              .map((p) => 500001 + p.idx * 2),
          );
        } finally {
          await alternate.query("ROLLBACK");
        }
      }
    },
  );
  await t.test(
    "Original location, scoped replies and review-only categories",
    async () => {
      const { id } = await call("citizen", "/reports", {
        ...body,
        requestId: crypto.randomUUID(),
        landmark: "Clock Tower",
        point: [73.08, 31.42],
      });
      const path = "/intake/" + id + "/";
      const place = { landmark: "D Ground" };
      await call("citizen", path + "ask", {}, 403);
      await call("dispatcher", path + "close", {}, 409);
      await call("dispatcher", path + "ask", {});
      await call("othercitizen", path + "answer", place, 404);
      await call("citizen", path + "answer", place);
      await call("citizen", path + "answer", place);
      await call("citizen", path + "correct", place, 403);
      await call("dispatcher", path + "correct", place);
      await call(
        "dispatcher",
        path + "correct",
        { landmark: "Canal Road" },
        409,
      );
      const current = (await dash("dispatcher")).incidents.find(
        (i) => i.id === id,
      );
      assert.equal(current.original_lng, 73.08);
      assert.equal(current.lng, 73.11);
      assert.equal(current.answer, "D Ground");
      assert.equal(current.timeline.length, 4);
      await call("dispatcher", "/incidents/" + id + "/verify", {});
      await call(
        "dispatcher",
        path + "correct",
        { landmark: "Canal Road", previous: "D Ground" },
        409,
      );
      for (const category of ["Fire", "Industrial accident", "Flood"]) {
        const key = crypto.randomUUID().replaceAll("-", "").repeat(2);
        const receipt = await call(null, "/guest/reports", {
          ...body,
          category,
          key,
          requestId: crypto.randomUUID(),
        });
        const path = "/intake/" + receipt.id + "/";
        await call("dispatcher", path + "ask", {});
        assert.deepEqual(await call(null, "/guest/track", { key }), {
          ...receipt,
          clarification: true,
        });
        const reply = { key, id: receipt.id, ...place };
        await call(
          null,
          "/guest/answer",
          { ...reply, key: "a".repeat(64) },
          404,
        );
        await call(null, "/guest/answer", reply);
        assert.deepEqual(await call(null, "/guest/track", { key }), receipt);
        await call(
          "dispatcher",
          "/incidents/" + receipt.id + "/verify",
          {},
          409,
        );
        await call("dispatcher", path + "close", {});
        await call("dispatcher", path + "close", {});
        assert.equal(
          (await call(null, "/guest/track", { key })).status,
          "Closed",
        );
      }
    },
  );
  await t.test(
    "Citizen signup, password rotation, access and session policy",
    async () => {
      const password = crypto.randomUUID(),
        alias = "exercise-reader";
      const signup = { alias, password };
      await call(null, "/register", { ...signup, role: "admin" }, 400);
      await call(null, "/register", { ...signup, organization: 1 }, 400);
      await call(null, "/register", { ...signup, password: "x" }, 400);
      const person = await call(null, "/register", signup);
      assert.equal(person.role, "citizen");
      await call(
        null,
        "/register",
        { alias: alias.toUpperCase(), password },
        409,
      );
      const login = async (password, status = 200) =>
        call(null, "/login", { email: person.email, password }, status);
      const session = await login(password);
      assert.equal(session.organization, null);
      tokens.reader = session.token;
      assert.equal(
        (await call("reader", "/dashboard/citizen")).incidents.length,
        0,
      );
      await call("reader", "/management/access", { id: person.id }, 403);
      const next = crypto.randomUUID();
      await call(
        "reader",
        "/account/password",
        { current: "invalid", next },
        400,
      );
      await call(
        "reader",
        "/account/password",
        { current: password, next },
        204,
      );
      await call("reader", "/dashboard/citizen", null, 401);
      await login(password, 401);
      tokens.reader = (await login(next)).token;
      const socket = io(url, { auth: { token: tokens.reader } });
      sockets.push(socket);
      await once(socket, "connect", { signal: AbortSignal.timeout(4000) });
      const admin = await dash("admin");
      assert.ok(!JSON.stringify(admin).includes(next));
      assert.ok(!JSON.stringify(admin).includes("password_hash"));
      const access = (id, enabled, generation, status) =>
        call(
          "admin",
          "/management/access",
          { id, enabled, generation },
          status,
        );
      await access(admin.account.id, false, 0, 403);
      const disconnected = once(socket, "disconnect", {
        signal: AbortSignal.timeout(5000),
      });
      await access(person.id, false, 1);
      await disconnected;
      await login(next, 401);
      await access(person.id, true, 1, 409);
      await access(person.id, true, 2);
      await call("reader", "/dashboard/citizen", null, 401);
      await login(next);
      const settings = { signup: false, hours: 2, revision: 0 };
      await call("admin", "/management/settings", settings);
      await call("admin", "/management/settings", settings, 409);
      await call(null, "/register", { ...signup, alias: "paused-test" }, 403);
      await call("admin", "/management/settings", {
        signup: true,
        hours: 8,
        revision: 1,
      });
    },
  );
  await t.test(
    "Hospital team isolation, staff restrictions and geographic eligibility",
    async () => {
      const admin = await dash("admin");
      const facility = admin.organizations.find((o) => o.hospital);
      const password = crypto.randomUUID(),
        alias = "shift-worker";
      const data = {
        alias,
        password,
        organization: facility.id,
        role: "hospital",
      };
      await call("citizen", "/management/staff", data, 403);
      await call(
        "admin",
        "/management/staff",
        { ...data, organization: 1 },
        400,
      );
      await call("admin", "/management/staff", { ...data, role: "admin" }, 400);
      const staff = await call("admin", "/management/staff", data);
      const session = await call(null, "/login", {
        email: staff.email,
        password,
      });
      tokens.worker = session.token;
      const home = await call("worker", "/dashboard/hospital");
      assert.deepEqual(
        home.hospitals.map((h) => h.id),
        [facility.hospital],
      );
      const other = admin.organizations.find(
        (o) => o.hospital && o.id !== facility.id,
      );
      const before = (
        await alternate.query("SELECT revision FROM hospitals WHERE id=$1", [
          other.hospital,
        ])
      ).rows[0];
      await call("worker", "/capacity", {
        beds: 8,
        icu: 2,
        ventilators: 1,
        revision: home.hospitals[0].revision,
      });
      assert.deepEqual(
        (
          await alternate.query("SELECT revision FROM hospitals WHERE id=$1", [
            other.hospital,
          ])
        ).rows[0],
        before,
      );
      assert.equal((await dash("hospital")).hospitals[0].beds, 8);
      await call("admin", "/management/access", {
        id: staff.id,
        generation: 0,
        enabled: false,
      });
      const primary = admin.accounts.find(
        (a) => a.organization === facility.id,
      );
      await call(
        "admin",
        "/management/access",
        { id: primary.id, generation: 0, enabled: false },
        409,
      );
      const provider = await call("admin", "/management/organization", {
        name: "Test west service",
        area: "West",
      });
      const unit = {
        kind: "unit",
        code: "RG-763",
        skills: ["basic"],
        equipment: [],
        organization: provider.id,
      };
      await call(
        "admin",
        "/registry",
        { ...unit, organization: facility.id },
        400,
      );
      const { accounts } = await call("admin", "/registry", unit);
      const driver = await call(null, "/login", {
        email: accounts[0],
        password: env.DEMO_PASSWORD,
      });
      tokens.west = driver.token;
      assert.equal(driver.organization, provider.id);
      await call("west", "/shift/start", { point: [73.13, 31.43] }, 403);
      await call("west", "/shift/start", { point: [73.08, 31.42] });
      await call(
        "admin",
        "/management/access",
        { id: driver.id, generation: 0, enabled: false },
        409,
      );
      const { id } = await call("citizen", "/reports", {
        ...body,
        landmark: "Canal Road",
        point: [73.13, 31.43],
        requestId: crypto.randomUUID(),
      });
      await call("dispatcher", "/incidents/" + id + "/verify", {});
      const plan = await call("dispatcher", "/plans/" + id);
      assert.ok(
        plan
          .find((v) => v.name === unit.code)
          .blocked.includes("Outside service area"),
      );
      await call(
        "dispatcher",
        "/incidents/" + id + "/assign",
        { vehicle: unit.code, reason: "Test alternate" },
        409,
      );
      await call("west", "/shift/end", {});
      const medic = (await dash("admin")).accounts.find(
        (a) => a.email === accounts[1],
      );
      await call("admin", "/management/access", {
        id: medic.id,
        enabled: false,
        generation: 0,
      });
      await call("west", "/shift/start", { point: [73.08, 31.42] }, 409);
    },
  );
  if (process.env.TEST_FORECAST && process.env.TEST_ROADS)
    await t.test(
      "Five-unit dispatch-only planning, excluded slots and stale joint confirmation",
      async () => {
        // Keep older fixtures from crossing the GPS expiry boundary mid-review.
        await alternate.query("UPDATE vehicles SET located_at=now()-interval '1 minute' WHERE on_duty");
        const drivers = [];
        for (let i = 0; i < 5; i++) {
          const code = "RG-89" + i;
          const { accounts } = await call("admin", "/registry", {
            kind: "unit",
            code,
            skills: ["basic", "advanced", "rescue"],
            equipment: ["monitor", "oxygen", "extrication"],
          });
          tokens[code] = (
            await call(null, "/login", {
              email: accounts[0],
              password: env.DEMO_PASSWORD,
            })
          ).token;
          drivers.push(code);
        }
        const { id } = await call("citizen", "/reports", {
          ...body,
          requestId: crypto.randomUUID(),
          point: [73.13, 31.43],
        });
        await call("dispatcher", "/incidents/" + id + "/verify", {
          casualties: 13,
        });
        for (const code of drivers)
          await call(code, "/shift/start", { point: [73.079, 31.418] });
        const input = { forecast: 1, target: 6 };
        const preview = () => call("dispatcher", "/standby/preview", input);
        const plan = await preview();
        assert.equal(plan.dispatchOnly, true);
        assert.ok(
          plan.excluded.some((x) => x.reason === "Outside first 12 slots"),
        );
        assert.equal(plan.waiting, plan.excluded.length);
        const send = (p, status) =>
          call(
            "dispatcher",
            "/incidents/" + p.dispatch[0].incident + "/assign",
            {
              vehicle: p.dispatch[0].name,
              reason: "Review joint match",
              joint: { token: p.token, input },
            },
            status,
          );
        await call(drivers[0], "/shift/move", { point: [73.08, 31.42] });
        await send(plan, 409);
        const updated = await preview();
        await send(updated, 200);
        const current = (await dash("dispatcher")).incidents.find(
          (i) => i.id === updated.dispatch[0].incident,
        );
        assert.equal(current.dispatch_review.source, "Joint plan");
      },
    );
});

test("Nearer unit can have a slower road route", async () => {
  const { replay, zones } = await import("../../simulation/algorithms/replay.js");
  const calls = [{ minute: 0, service: 10, landmark: zones[0], casualties: 1 }];
  const roads = [
    [{ straight: 100, meters: 900, seconds: 90, back: 100 }],
    [{ straight: 200, meters: 400, seconds: 40, back: 50 }],
  ];
  const [frame] = replay(calls, roads, {
    fleet: 2,
    start: 0,
    length: 1,
    disruption: "none",
  });
  assert.deepEqual(frame.A.units, [1]);
  assert.deepEqual(frame.B.units, [2]);
  assert.equal(frame.B.response, 40);
});
