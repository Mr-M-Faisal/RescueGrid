import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import {
  categories,
  reportStatuses,
  reportConditions,
} from "../../../shared/contracts/index.js";
import { locations, zones } from "../../../simulation/algorithms/replay.js";
import { study } from "../../../simulation/experiments/study.js";
import { transaction, pool } from "../config/db.js";
import { audit } from "./coordination.js";
import { renderReport } from "../services/exports.js";

const id = z.number().int().positive().max(2147483647);
const day = z.iso.date().refine((v) => v >= "2000-01-01");
const filter = z
  .strictObject({
    from: day.optional(),
    to: day.optional(),
    zone: z.enum(zones).optional(),
    status: z.enum(reportStatuses).optional(),
    category: z.enum(categories).optional(),
    study: id.optional(),
  })
  .refine((f) => !f.from || !f.to || f.from <= f.to);
const round = (x) => (x == null ? null : Number(x.toFixed(3)));
const duration = (a, b) =>
  a && b ? Math.max(0, (new Date(b) - new Date(a)) / 1000) : null;
const sorted = (xs) => xs.filter((n) => n != null).sort((a, b) => a - b);
const pct = (xs, p = 0.5) =>
  xs.length ? round(xs[Math.ceil(p * xs.length) - 1]) : null;
const percentage = (n, d) => (d ? round((n * 100) / d) : null);
const table = (name, columns, rows) => ({ name, columns, rows });
const stamp = (t) =>
  new Date(+new Date(t) + 5 * 3600000)
    .toISOString()
    .slice(0, 19)
    .replace("T", " ");

async function operations(db, f) {
  const from = f.from ? new Date(f.from + "T00:00:00+05:00") : new Date(0);
  const until = f.to
    ? new Date(+new Date(f.to + "T00:00:00+05:00") + 86400000)
    : new Date(8640000000000000);
  const now = (await db.query("SELECT now() AS t")).rows[0].t;
  const end = new Date(Math.min(+now, +until));
  // Only selected roots cross the SQL boundary. Coordinates never leave PostgreSQL.
  const { rows: cases } = await db.query(
    `WITH roots AS (
 SELECT i.id,i.created_at,cp.public_status status,r.category,cp.requested,cp.outstanding,
 (SELECT z.key FROM jsonb_each($6::jsonb) z ORDER BY ST_Distance(r.location,ST_SetSRID(ST_MakePoint((z.value->>0)::float,(z.value->>1)::float),4326)::geography),z.key LIMIT 1) zone
 FROM incidents i JOIN case_progress cp ON cp.id=i.id JOIN mission_reports r ON r.incident=i.id
 WHERE i.merged_into IS NULL AND i.parent_id IS NULL AND i.created_at>=$1 AND i.created_at<$2
 AND ($3::text IS NULL OR r.category=$3) AND ($4::text IS NULL OR cp.public_status=$4))
 SELECT * FROM roots WHERE $5::text IS NULL OR zone=$5 ORDER BY created_at DESC,id DESC`,
    [from, end, f.category, f.status, f.zone, locations],
  );
  const ids = cases.map((c) => c.id);
  const { rows: missions } = await db.query(
    `SELECT coalesce(i.parent_id,i.id) root,i.id,a.vehicle,a.assigned_at,a.acknowledged_at,a.released_at,
 (SELECT min(occurred_at) FROM events WHERE incident=i.id AND status='At scene') arrived
 FROM incidents i LEFT JOIN assignments a ON a.incident=i.id WHERE coalesce(i.parent_id,i.id)=ANY($1::int[])`,
    [ids],
  );
  const { rows: shifts } = await db.query(
    `SELECT v.code,coalesce(sum(extract(epoch FROM least(coalesce(s.ended_at,$2),$2)-greatest(s.started_at,$1))) FILTER(WHERE s.id IS NOT NULL),0)::float duty
 FROM vehicles v LEFT JOIN shifts s ON s.vehicle=v.code AND s.started_at<$2 AND (s.ended_at IS NULL OR s.ended_at>$1) AND $2::timestamptz>$1::timestamptz GROUP BY v.code ORDER BY v.code`,
    [from, end],
  );
  const { rows: facilities } = await db.query(
    `SELECT h.id,h.name,r.id referral,r.status,r.requested_at,r.decision_at,t.submitted_at,t.received_at FROM hospitals h LEFT JOIN
 (SELECT f.* FROM referrals f JOIN incidents i ON i.id=f.incident WHERE coalesce(i.parent_id,i.id)=ANY($1::int[])) r ON h.id=r.hospital LEFT JOIN handovers t ON t.referral=r.id ORDER BY h.id`,
    [ids],
  );
  const grouped = Map.groupBy(missions, (m) => m.root);
  const history = cases.map((c) => {
    const jobs = grouped.get(c.id);
    const first = (key) =>
      sorted(jobs.map((j) => duration(c.created_at, j[key])))[0] ?? null;
    return [
      c.id,
      stamp(c.created_at),
      c.zone,
      c.category,
      c.status,
      c.requested,
      c.outstanding,
      round(first("assigned_at")),
      round(first("arrived")),
    ];
  });
  const times = sorted(history.map((h) => h[8]));
  const dispatch = sorted(history.map((h) => h[7]));
  const waiting = cases.filter(
    (c) => c.status === "Reported" || c.outstanding > 0,
  ).length;
  let busySeconds = 0;
  const fleet = shifts.map((v) => {
    const jobs = missions.filter((m) => m.vehicle === v.code);
    const seconds = jobs.reduce(
      (n, m) =>
        n +
        Math.max(
          0,
          Math.min(+end, +(m.released_at || end)) -
            Math.max(+from, +m.assigned_at),
        ) /
          1000,
      0,
    );
    busySeconds += seconds;
    return [
      v.code,
      jobs.length,
      jobs.filter((m) => m.released_at).length,
      round(v.duty / 60),
      round(seconds / 60),
      percentage(seconds, v.duty),
      pct(sorted(jobs.map((m) => duration(m.assigned_at, m.acknowledged_at)))),
    ];
  });
  const hospitals = Array.from(
    Map.groupBy(facilities, (h) => h.id).values(),
    (rows) => {
      const refs = rows.filter((r) => r.referral);
      const count = (status) => refs.filter((r) => r.status === status).length;
      const declines = count("Declined");
      const decisions = refs.filter((r) => r.decision_at);
      return [
        rows[0].name,
        refs.length,
        count("Pending"),
        decisions.length - declines,
        declines,
        count("Expired"),
        count("Received"),
        percentage(decisions.length - declines, decisions.length),
        pct(
          sorted(decisions.map((r) => duration(r.requested_at, r.decision_at))),
        ),
        pct(sorted(refs.map((r) => duration(r.submitted_at, r.received_at)))),
      ];
    },
  );
  const sum = (rows, k) => rows.reduce((n, row) => n + row[k], 0);
  const trend = Array.from(
    Map.groupBy(history, (row) => row[1].slice(0, 10)),
    ([date, rows]) => {
      const served = sorted(rows.map((r) => r[8]));
      return [
        date,
        rows.length,
        served.length,
        pct(served),
        pct(served, 0.9),
        rows.filter((r) => r[4] === "Closed").length,
      ];
    },
  );
  return [
    table(
      "Overview",
      ["Measure", "Value"],
      [
        ["Incidents", cases.length],
        ["In queue", waiting],
        ["Arrived", times.length],
        ["Median response (s)", pct(times)],
        ["P90 response (s)", pct(times, 0.9)],
        [
          "Within 6 min (%)",
          percentage(times.filter((t) => t <= 360).length, cases.length),
        ],
        ["Closed", cases.filter((c) => c.status === "Closed").length],
        ["No arrival recorded", cases.length - times.length],
        ["Unassigned slots", cases.reduce((n, c) => n + c.outstanding, 0)],
        ["Median dispatch (s)", pct(dispatch)],
        [
          "Utilization (%)",
          percentage(
            busySeconds,
            shifts.reduce((total, v) => total + v.duty, 0),
          ),
        ],
        ["Declined referrals", sum(hospitals, 4)],
      ],
    ),
    table(
      "Daily",
      ["Date PKT", "Cases", "Arrived", "Median s", "P90 s", "Closed"],
      trend,
    ),
    table(
      "Incidents",
      [
        "Case",
        "Reported PKT",
        "Zone",
        "Category",
        "Status",
        "Slots",
        "Waiting",
        "Dispatch s",
        "Arrival s",
      ],
      history,
    ),
    table(
      "Fleet",
      [
        "Unit",
        "Assigned",
        "Released",
        "Duty min",
        "Busy min",
        "Utilization %",
        "Median ack s",
      ],
      fleet,
    ),
    table(
      "Hospitals",
      [
        "Facility",
        "Requests",
        "Pending",
        "Accepted",
        "Declined",
        "Expired",
        "Received",
        "Accept %",
        "Decision s",
        "Receipt s",
      ],
      hospitals,
    ),
  ];
}

const metrics = {
  median: "Median s",
  p90: "P90 s",
  unserved: "Unserved %",
  missing: "Unfilled slots",
  reached: "Within 6 min %",
  empty: "Empty km",
  relocation: "Move km",
  utilization: "Utilization %",
  ms: "Compute ms",
};
async function research(db, studyId, fail) {
  const row = (
    await db.query(
      `SELECT d.id,d.seed,d.snapshot,s.inputs,s.results FROM demand_runs d LEFT JOIN policy_studies s ON s.forecast=d.id AND s.id=$1 WHERE $1::int IS NULL OR s.id=$1 ORDER BY d.id DESC LIMIT 1`,
      [studyId],
    )
  ).rows[0];
  if (!row && studyId) fail(404, "Study unavailable");
  if (!row) return [];
  const sheets = [
    table(
      "Forecast",
      ["Run", "Seed", "Zone", "Model", "Validation MAE", "Test MAE"],
      row.snapshot.zones.map((z) => [
        row.id,
        row.seed,
        z.name,
        z.winner,
        round(z.validation[z.winner]),
        round(z.test[z.winner]),
      ]),
    ),
  ];
  if (!studyId) return sheets;
  const comparison = [],
    regional = [],
    paired = [];
  for (const name of reportConditions) {
    const result = name === "Baseline" ? row.results : study(row.inputs, name);
    for (const m of result.metrics)
      comparison.push([
        name,
        metrics[m.key],
        ...m.values.map(round),
        round(m.difference),
        round(m.low),
        round(m.high),
      ]);
    for (const z of result.byZone)
      regional.push([
        name,
        z.name,
        ...z.values.map(round),
        round(z.values[3] - z.values[2]),
      ]);
    for (const r of result.runs)
      paired.push([
        name,
        r.seed,
        r.C.p90,
        r.D.p90,
        r.D.p90 - r.C.p90,
        round(r.C.unserved),
        round(r.D.unserved),
        r.D.moves.length,
      ]);
  }
  return [
    ...sheets,
    table(
      "Sensitivity",
      ["Scenario", "Measure", "A", "B", "C", "D", "D - C", "CI low", "CI high"],
      comparison,
    ),
    table(
      "Zone coverage",
      ["Scenario", "Zone", "A %", "B %", "C %", "D %", "D - C pp"],
      regional,
    ),
    table(
      "Paired runs",
      [
        "Scenario",
        "Seed",
        "C p90 s",
        "D p90 s",
        "Delta s",
        "C missed %",
        "D missed %",
        "D moves",
      ],
      paired,
    ),
  ];
}
export function analytics(app, { io, fail }) {
  app.use("/analytics", (req, res, next) => {
    if (!["admin", "dispatcher"].includes(req.user.role))
      fail(403, "Report access required");
    next();
  });
  app.get("/analytics", async ({ user }, res) => {
    const { rows } = await pool.query(
      "SELECT id,created_at,filters FROM analytics_reports WHERE owner_id=$1 ORDER BY id DESC LIMIT 100",
      [user.id],
    );
    const studies = (
      await pool.query(
        "SELECT id,forecast FROM policy_studies ORDER BY id DESC LIMIT 100",
      )
    ).rows;
    res.json({ reports: rows, studies, zones });
  });
  app.post("/analytics", async ({ body, user }, res) => {
    const { requestId, filters } = z
      .strictObject({ requestId: z.uuid(), filters: filter })
      .parse(body);
    const lookup = async (db) =>
      (
        await db.query(
          "SELECT id,created_at,filters,snapshot FROM analytics_reports WHERE request_id=$1 AND owner_id=$2",
          [requestId, user.id],
        )
      ).rows[0];
    const record = await transaction(async (db) => {
      await db.query("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ");
      const old = await lookup(db);
      if (old) return old;
      const snapshot = [
        ...(await operations(db, filters)),
        ...(await research(db, filters.study, fail)),
      ];
      const {
        rows: [row],
      } = await db.query(
        "INSERT INTO analytics_reports(owner_id,request_id,filters,snapshot) VALUES($1,$2,$3,$4) RETURNING id,created_at,filters,snapshot",
        [user.id, requestId, filters, JSON.stringify(snapshot)],
      );
      await audit(db, user, "Generated analytics report", { report: row.id });
      return row;
    }).catch(async (err) => {
      if (err.code !== "23505") throw err;
      const existing = await lookup(pool);
      if (!existing) throw err;
      return existing;
    });
    if (!isDeepStrictEqual(record.filters, filters))
      fail(409, "Filters changed on retry");
    io.to("audit").emit("refresh");
    res.json(record);
  });
  app.get("/analytics/:id", async ({ user, params, query }, res) => {
    const format = z.enum(["pdf", "xlsx"]).optional().parse(query.format);
    const row = (
      await pool.query(
        "SELECT id,created_at,filters,snapshot FROM analytics_reports WHERE id=$1 AND owner_id=$2",
        [id.parse(Number(params.id)), user.id],
      )
    ).rows[0];
    if (!row) fail(404, "Report unavailable");
    if (!format) return res.json(row);
    const bytes = await renderReport(row, format);
    await audit(pool, user, "Generated " + format + " export", {
      report: row.id,
    });
    io.to("audit").emit("refresh");
    res
      .attachment("RescueGrid-" + row.id + "." + format)
      .send(Buffer.from(bytes));
  });
}
