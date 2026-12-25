import { createHash } from "node:crypto";
import { scopedTimes } from "../services/impact.js";
import { coverage } from "../../../simulation/algorithms/optimizer.js";
import { covers, dispatchPolicy } from "../../../shared/contracts/index.js";
import { z } from "zod";
import { pool, transaction } from "../config/db.js";
import { audit } from "./coordination.js";
import { matrix } from "../services/coverage-roads.js";
import {
  joint,
  limits,
  optimize,
} from "../../../simulation/algorithms/optimizer.js";
import { study } from "../../../simulation/experiments/study.js";
import { locations, zones } from "../../../simulation/algorithms/replay.js";

const id = z.number().int().positive().max(2147483647);
const config = z.strictObject({
  forecast: id,
  target: z.number().int().min(3).max(12),
  fixed: z.record(z.string(), id.nullable()).default({}),
});
async function predictions(db, forecast, fail) {
  const {
    rows: [row],
  } = await db.query("SELECT snapshot FROM demand_runs WHERE id=$1", [
    forecast,
  ]);
  if (!row) fail(404, "Select a saved forecast");
  const series = zones.map((name) =>
    row.snapshot.zones.find((z) => z.name === name),
  );
  if (series.some((z) => !z)) fail(409, "Incompatible forecast geography");
  return Array.from({ length: 169 }, (_, i) =>
    series.map((z) => z.estimates[z.winner][i]),
  );
}
async function preview(db, input, fail) {
  const rules = { ...limits, target: input.target * 60 };
  const weights = (await predictions(db, input.forecast, fail)).at(-1);
  const { rows: sites } = await db.query(
    "SELECT * FROM standby_sites WHERE enabled ORDER BY id",
  );
  const { rows: units } =
    await db.query(`SELECT v.code name,o.area,v.located_at,v.driver,v.skills,v.equipment,s.id shift,
 ST_X(v.position::geometry) lng,ST_Y(v.position::geometry) lat,
 (SELECT count(*)::int FROM standby_orders WHERE shift=s.id AND outcome IS DISTINCT FROM 'declined') moves
 FROM vehicles v JOIN organizations o ON o.id=v.organization JOIN shifts s ON s.vehicle=v.code AND s.ended_at IS NULL
 WHERE v.on_duty AND v.paramedic IS NOT NULL AND v.located_at>clock_timestamp()-interval '30 seconds'
 AND NOT EXISTS(SELECT FROM assignments WHERE vehicle=v.code AND released_at IS NULL)
 AND NOT EXISTS(SELECT FROM standby_orders WHERE vehicle=v.code AND outcome IS NULL) ORDER BY v.code`);
  if (units.length > dispatchPolicy.jointLimit)
    fail(409, "Joint planning supports eight units. Use individual dispatch.");
  const dispatchOnly = units.length > 4;
  if (dispatchOnly && Object.keys(input.fixed).length)
    fail(409, "Fleet changed. Refresh coverage.");
  if (
    Object.keys(input.fixed).some((name) => !units.some((u) => u.name === name))
  )
    fail(409, "Fleet changed. Refresh coverage.");
  const { rows: queue } = await db.query(
    `SELECT i.id,coalesce(i.parent_id,i.id) AS root,i.needs,ST_X(r.location::geometry) lng,ST_Y(r.location::geometry) lat FROM incidents i JOIN mission_reports r ON i.id=r.incident WHERE i.status='Verified' ORDER BY i.id`,
  );
  const jobs = queue.slice(0, dispatchPolicy.jobLimit);
  const roads = units.length
    ? (await matrix(sites, units, jobs, fail)).slice(sites.length)
    : [];
  units.forEach((u, i) => {
    u.times = scopedTimes(roads[i].times, u.area);
    u.options = roads[i].options
      .filter((m) => covers(u.area, sites[m.site].lng))
      .map((m) => ({
        ...m,
        times: scopedTimes(m.times, u.area),
        site: sites[m.site].id,
      }));
    u.fixed = input.fixed[u.name];
  });
  const before = coverage(units, weights, rules);
  const plan = dispatchOnly
    ? { before, after: before, moves: [], feasible: false }
    : optimize(units, weights, rules);
  const families = Array.from(Map.groupBy(jobs, (j) => j.root).values());
  const requests = families.map((group) => {
    const job = group[0],
      j = jobs.indexOf(job);
    return {
      slots: group.length,
      times: units.map((u, i) =>
        covers(u.area, job.lng) &&
        job.needs.every((item) => [...u.skills, ...u.equipment].includes(item))
          ? roads[i].jobs[j]
          : null,
      ),
    };
  });
  const dispatch = joint(units, requests, weights, rules);
  const consumed = families.map(() => 0);
  const matches = dispatch.pairs.map((p) => ({
    incident: families[p.j][consumed[p.j]++].id,
    name: units[p.i].name,
    seconds: p.seconds,
  }));
  const excluded = queue.flatMap((job, i) => {
    if (i >= jobs.length)
      return [{ id: job.id, reason: "Outside first 12 slots" }];
    if (matches.some((m) => m.incident === job.id)) return [];
    const request = requests[families.findIndex((f) => f.includes(job))];
    return [
      {
        id: job.id,
        reason: request.times.some((t) => t != null)
          ? "No remaining crew"
          : "No eligible road route",
      },
    ];
  });
  const report = {
    ...plan,
    dispatchOnly,
    excluded,
    expires: units.length
      ? Math.min(...units.map((u) => new Date(u.located_at).getTime() + 30000))
      : null,
    zones,
    points: Object.values(locations),
    sites,
    units: units.map((u) => ({
      name: u.name,
      moves: u.moves,
      shift: u.shift,
      options: u.options.map((o) => o.site),
    })),
    dispatch: matches,
    waiting: excluded.length,
    lost: dispatch.lost,
    uncovered: dispatch.remaining.rows.flatMap((r, i) =>
      plan.before.rows[i].seconds != null &&
      plan.before.rows[i].seconds <= rules.target &&
      (r.seconds == null || r.seconds > rules.target)
        ? [zones[i]]
        : [],
    ),
  };
  const token = createHash("sha256")
    .update(
      JSON.stringify([input, report, units.map((u) => u.located_at), jobs]),
    )
    .digest("hex");
  return { ...report, token };
}
export async function validateJoint(db, review, id, vehicle, fail) {
  const input = config.parse(review.input);
  const plan = await preview(db, input, fail);
  if (
    plan.token !== review.token ||
    !plan.dispatch.some((p) => p.incident === id && p.name === vehicle)
  )
    fail(409, "Plan changed. Review a fresh preview.");
  return {
    forecast: input.forecast,
    target: input.target,
    lost: plan.lost,
    uncovered: plan.uncovered,
    waiting: plan.waiting,
  };
}
export function standby(app, { io, fail }) {
  app.use("/standby", (req, res, next) => {
    if (!["dispatcher", "admin"].includes(req.user.role))
      fail(403, "Planning access required");
    next();
  });
  app.get("/standby", async (req, res) => {
    const sites = (await pool.query("SELECT * FROM standby_sites ORDER BY id"))
      .rows;
    const studies = (
      await pool.query(
        "SELECT id,forecast,created_at FROM policy_studies ORDER BY id DESC LIMIT 50",
      )
    ).rows;
    res.json({ sites, studies });
  });
  app.post("/standby/site", async ({ user, body }, res) => {
    if (user.role !== "admin") fail(403, "Admin access required");
    const input = z
      .union([
        z.strictObject({ id, enabled: z.boolean() }),
        z.strictObject({
          name: z.string().trim().min(3).max(40),
          lng: z.number().min(73.064).max(73.137),
          lat: z.number().min(31.401).max(31.446),
        }),
      ])
      .parse(body);
    const site = await transaction(async (db) => {
      await db.query("LOCK TABLE standby_sites IN SHARE ROW EXCLUSIVE MODE");
      if (
        !input.enabled &&
        input.id &&
        (
          await db.query(
            "SELECT FROM standby_orders WHERE site=$1 AND outcome IS NULL",
            [input.id],
          )
        ).rowCount
      )
        fail(409, "A move is pending for this site");
      if (
        input.enabled !== false &&
        (
          await db.query(
            "SELECT FROM standby_sites WHERE enabled AND id IS DISTINCT FROM $1",
            [input.id],
          )
        ).rowCount >= 8
      )
        fail(409, "Disable a site before enabling another");
      const {
        rows: [row],
      } = input.id
        ? await db.query(
            "UPDATE standby_sites SET enabled=$2 WHERE id=$1 RETURNING *",
            [input.id, input.enabled],
          )
        : await db.query(
            "INSERT INTO standby_sites(name,lng,lat) VALUES($1,$2,$3) RETURNING *",
            [input.name, input.lng, input.lat],
          );
      if (!row) fail(404, "Unknown site");
      await audit(db, user, "Standby site updated", {
        site: row.id,
        enabled: row.enabled,
      });
      return row;
    });
    io.to(["dispatch", "audit"]).emit("refresh");
    res.json(site);
  });
  app.post("/standby/preview", async ({ body, user }, res) => {
    if (user.role !== "dispatcher") fail(403, "Dispatcher required");
    res.json(await preview(pool, config.parse(body), fail));
  });
  app.post("/standby/decision", async ({ body, user }, res) => {
    if (user.role !== "dispatcher") fail(403, "Dispatcher required");
    const { requestId, action, input, token } = z
      .strictObject({
        requestId: z.uuid(),
        action: z.enum(["approve", "reject"]),
        input: config,
        token: z.string().length(64),
      })
      .parse(body);
    const drivers = await transaction(async (db) => {
      await db.query("SELECT code FROM vehicles ORDER BY code FOR UPDATE");
      await db.query("LOCK TABLE standby_sites IN SHARE MODE");
      const old = (
        await db.query("SELECT * FROM coverage_decisions WHERE id=$1", [
          requestId,
        ])
      ).rows[0];
      if (old) {
        if (
          old.actor !== user.id ||
          old.details.token !== token ||
          old.action !== action
        )
          fail(409, "Request already used");
        return [];
      }
      const plan = await preview(db, input, fail);
      if (plan.token !== token)
        fail(409, "Plan changed. Review a fresh preview.");
      if (action === "approve" && (!plan.feasible || !plan.moves.length))
        fail(409, "No feasible moves to approve");
      await db.query(
        "INSERT INTO coverage_decisions(id,actor,forecast,action,details) VALUES($1,$2,$3,$4,$5)",
        [requestId, user.id, input.forecast, action, { ...plan, input }],
      );
      const drivers = [];
      if (action === "approve")
        for (const move of plan.moves) {
          const unit = plan.units.find((u) => u.name === move.name);
          const result = await db.query(
            `INSERT INTO standby_orders(decision,site,shift,vehicle) SELECT $1,$2,$3,code FROM vehicles WHERE code=$4 AND located_at>clock_timestamp()-interval '30 seconds' RETURNING vehicle`,
            [requestId, move.site, unit.shift, move.name],
          );
          if (!result.rowCount)
            fail(409, "Position expired. Refresh the plan.");
          drivers.push(
            (
              await db.query("SELECT driver FROM vehicles WHERE code=$1", [
                move.name,
              ])
            ).rows[0].driver,
          );
        }
      await audit(db, user, "Standby " + action, {
        forecast: input.forecast,
        modified: Object.keys(input.fixed).length > 0,
        orders: drivers.length,
      });
      return drivers;
    });
    io.to(["dispatch", "audit", ...drivers.map((d) => "user:" + d)]).emit(
      "refresh",
    );
    res.json({ action });
  });
  app.post("/relocation", async ({ body, user }, res) => {
    if (user.role !== "driver") fail(403, "Driver required");
    const { order, outcome } = z
      .strictObject({ order: id, outcome: z.enum(["arrived", "declined"]) })
      .parse(body);
    await transaction(async (db) => {
      await db.query("SELECT code FROM vehicles WHERE driver=$1 FOR UPDATE", [
        user.id,
      ]);
      const {
        rows: [row],
      } = await db.query(
        `SELECT o.*,s.lng,s.lat,v.gps FROM standby_orders o JOIN standby_sites s ON s.id=o.site JOIN vehicles v ON v.code=o.vehicle WHERE o.id=$1 AND v.driver=$2 FOR UPDATE OF o`,
        [order, user.id],
      );
      if (!row) fail(404, "No such order");
      if (row.outcome === outcome) return;
      if (row.outcome) fail(409, "Order no longer active");
      if (outcome === "arrived") {
        if (row.gps)
          fail(409, "Stop GPS and publish a simulated position first");
        await db.query(
          "UPDATE vehicles SET position=ST_SetSRID(ST_MakePoint($1,$2),4326),located_at=now() WHERE code=$3",
          [row.lng, row.lat, row.vehicle],
        );
      }
      await db.query(
        "UPDATE standby_orders SET outcome=$1,ended_at=now() WHERE id=$2",
        [outcome, order],
      );
      await audit(db, user, "Standby " + outcome, {
        order,
        vehicle: row.vehicle,
      });
    });
    io.to(["dispatch", "audit", "user:" + user.id]).emit("refresh");
    res.json({ outcome });
  });
  app.get("/standby/study/:id", async ({ params }, res) => {
    const {
      rows: [row],
    } = await pool.query(
      "SELECT id,forecast,inputs,results FROM policy_studies WHERE id=$1",
      [id.parse(Number(params.id))],
    );
    if (!row) fail(404, "Unknown study");
    res.json(row);
  });
  app.post("/standby/study", async ({ body, user }, res) => {
    if (user.role !== "admin") fail(403, "Admin required");
    const { forecast, requestId } = z
      .strictObject({ forecast: id, requestId: z.uuid() })
      .parse(body);
    const prior = (
      await pool.query(
        "SELECT id,forecast,inputs,results FROM policy_studies WHERE owner_id=$1 AND request_id=$2",
        [user.id, requestId],
      )
    ).rows[0];
    if (prior) {
      if (prior.forecast !== forecast) fail(409, "Request already used");
      return res.json(prior);
    }
    const sites = (
      await pool.query("SELECT * FROM standby_sites WHERE enabled ORDER BY id")
    ).rows;
    if (sites.length < 4) fail(409, "Enable at least four study sites");
    const inputs = {
      sites,
      forecast: await predictions(pool, forecast, fail),
      roads: await matrix(sites, [], [], fail),
      rules: limits,
      seeds: Array.from({ length: 20 }, (_, i) => 7001 + i),
    };
    const results = study(inputs);
    const row = await transaction(async (db) => {
      const {
        rows: [saved],
      } = await db.query(
        "INSERT INTO policy_studies(owner_id,request_id,forecast,inputs,results) VALUES($1,$2,$3,$4,$5) RETURNING id",
        [user.id, requestId, forecast, inputs, results],
      );
      await audit(db, user, "Compared four policies", {
        study: saved.id,
        forecast,
      });
      return saved;
    });
    io.to("audit").emit("refresh");
    res.json({ ...row, forecast, inputs, results });
  });
}
