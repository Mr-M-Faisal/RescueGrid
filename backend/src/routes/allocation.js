import { z } from "zod";
import { performance } from "node:perf_hooks";
import { assess } from "../services/impact.js";
import { validateJoint } from "./standby.js";
import { hosted, pool, transaction, hash } from "../config/db.js";
import { rank, summary, route } from "../services/routing.js";
import { capabilities, areas, covers } from "../../../shared/contracts/index.js";
const skills = z.array(z.enum(capabilities.skills)).min(1);
const equipment = z.array(z.enum(capabilities.equipment));
const base = z.enum(Object.keys(areas));
const unit = z.object({
  kind: z.literal("unit"),
  organization: z.number().int().positive().default(1),
  code: z.string().regex(/^RG-[0-9]{2,5}$/),
  skills,
  equipment,
});
const facility = z.object({
  kind: z.literal("hospital"),
  name: z.string().trim().min(3).max(60),
  base,
});
export const requirements = z
  .array(z.enum([...capabilities.skills, ...capabilities.equipment]))
  .max(6)
  .default([]);
export async function hospitalOrg(db, id) {
  const {
    rows: [org],
  } = await db.query(
    "INSERT INTO organizations(hospital,name) SELECT id,name FROM hospitals WHERE id=$1 ON CONFLICT(hospital) DO UPDATE SET name=excluded.name RETURNING id",
    [id],
  );
  return org.id;
}
export async function register(db, input) {
  const data = z.discriminatedUnion("kind", [unit, facility]).parse(input);
  const accounts = [];
  const password = z
    .string()
    .min(12)
    .max(128)
    .refine((v) => v.trim().length >= 12);
  const passwords = hosted
    ? data.kind === "unit"
      ? z
          .object({ driver: password, paramedic: password })
          .refine((p) => p.driver !== p.paramedic)
          .parse(input.passwords)
      : z.object({ hospital: password }).parse(input.passwords)
    : null;
  async function account(role, tag, org = data.organization) {
    const email = role + "-" + tag + "@rescuegrid.test";
    const {
      rows: [user],
    } = await db.query(
      "INSERT INTO users(email,role,password_hash,organization) VALUES($1,$2,$3,$4) RETURNING id",
      [
        email,
        role,
        await hash(hosted ? passwords[role] : process.env.DEMO_PASSWORD),
        org,
      ],
    );
    accounts.push(email);
    return user.id;
  }
  if (data.kind === "unit") {
    if (
      !(
        await db.query(
          "SELECT FROM organizations WHERE id=$1 AND hospital IS NULL",
          [data.organization],
        )
      ).rowCount
    )
      throw Object.assign(Error("Choose a fleet organization"), {
        status: 400,
      });
    const tag = data.code.toLowerCase();
    await db.query(
      "INSERT INTO vehicles(code,driver,paramedic,equipment,skills,on_duty,organization) VALUES($1,$2,$3,$4,$5,false,$6)",
      [
        data.code,
        await account("driver", tag),
        await account("paramedic", tag),
        data.equipment,
        data.skills,
        data.organization,
      ],
    );
  } else {
    const {
      rows: [h],
    } = await db.query(
      "INSERT INTO hospitals(name,location) VALUES($1,ST_SetSRID(ST_MakePoint($2,$3),4326)) RETURNING id",
      [data.name, ...areas[data.base]],
    );
    await db.query("UPDATE hospitals SET manager=$2 WHERE id=$1", [
      h.id,
      await account("hospital", h.id, await hospitalOrg(db, h.id)),
    ]);
  }
  return accounts;
}
export async function directory() {
  return (
    await pool.query(
      `SELECT v.code name,d.email account,p.email crew,v.equipment,v.skills FROM vehicles v JOIN users d ON v.driver=d.id LEFT JOIN users p ON p.id=v.paramedic UNION ALL SELECT h.name,u.email,null,null,null FROM hospitals h JOIN users u ON h.manager=u.id ORDER BY name`,
    )
  ).rows;
}
async function scene(db, id) {
  return (
    await db.query(
      `SELECT i.needs,ST_X(r.location::geometry) lng,ST_Y(r.location::geometry) lat FROM mission_reports r JOIN incidents i ON r.incident=i.id WHERE i.id=$1`,
      [id],
    )
  ).rows[0];
}
async function units(db, id) {
  const incident = await scene(db, id);
  if (!incident) return [];
  const { rows } =
    await db.query(`SELECT v.code name,o.area,v.located_at,v.skills,v.equipment,v.paramedic,v.on_duty,
 ST_X(v.position::geometry) lng,ST_Y(v.position::geometry) lat,
 v.located_at>clock_timestamp()-interval '30 seconds' fresh,
 EXISTS(SELECT FROM assignments WHERE vehicle=v.code AND released_at IS NULL) busy FROM vehicles v JOIN organizations o ON o.id=v.organization ORDER BY v.code`);
  return rank(
    rows.map((v) => {
      const blocked = [];
      if (!v.on_duty) blocked.push("Off duty");
      else if (!v.fresh) blocked.push("Stale location");
      if (v.busy) blocked.push("Busy");
      if (!covers(v.area, incident.lng)) blocked.push("Outside service area");
      if (!v.paramedic) blocked.push("No paramedic");
      for (const item of incident.needs)
        if (![...v.skills, ...v.equipment].includes(item))
          blocked.push("Missing " + item);
      return {
        ...v,
        blocked,
        samePin: v.lng === incident.lng && v.lat === incident.lat,
      };
    }),
    [incident.lng, incident.lat],
    "unit",
  );
}
export async function assign(db, id, user, body, fail) {
  const start = performance.now();
  const { vehicle, reason, token, joint } = z
    .object({
      vehicle: z.string(),
      token: z.string().length(64).optional(),
      joint: z
        .object({ input: z.unknown(), token: z.string().length(64) })
        .optional(),
      reason: z.string().trim().max(160).optional(),
    })
    .parse(body);
  // Serialize fleet changes during the bounded local route comparison.
  await db.query("SELECT code FROM vehicles ORDER BY code FOR UPDATE");
  const rows = await units(db, id);
  const chosen = rows.find((v) => v.name === vehicle);
  if (!chosen || chosen.blocked.length)
    fail(409, "Unit no longer eligible. Review the fleet.");
  const plan =
    token || joint
      ? await assess(db, id, rows, start)
      : {
          best: rows[0]?.trip ? rows[0].name : null,
          forecast: null,
          impact: null,
          unavailable: "Manual dispatch",
        };
  const best = plan.best;
  if (token && token !== plan.token)
    fail(409, "Dispatch plan changed. Review again.");
  if (joint && token) fail(400, "Invalid fields");
  const batch = joint
    ? await validateJoint(db, joint, id, vehicle, fail)
    : null;
  if ((best !== vehicle || !token) && (!reason || reason.length < 4))
    fail(409, "Explain the alternative or manual assignment.");
  if ((token || batch) && plan.expires !== null && Date.now() >= plan.expires)
    fail(409, "Dispatch plan changed. Review again.");
  const impact = plan.impact;
  const decision = {
    best,
    reason: reason || null,
    candidates: summary(rows).map((c) => {
      const choice = impact?.choices[c.name];
      if (!choice) return c;
      const { lost, gaps, risk, extra, score } = choice;
      return { ...c, lost, gaps, risk, extra, score };
    }),
    review: {
      vehicle,
      source: batch
        ? "Joint plan"
        : token
          ? "Single review"
          : "Manual dispatch",
      forecast: plan.forecast,
      balanced: impact?.balanced ?? null,
      choice: impact?.choices[vehicle] ?? null,
      baseline: impact?.baseline ?? null,
      unavailable: plan.unavailable,
      batch,
      elapsed: Math.ceil(performance.now() - start),
    },
  };
  const result = await db.query(
    `INSERT INTO assignments(incident,vehicle,dispatcher,decision) SELECT $1,code,$2,$4 FROM vehicles WHERE code=$3 AND on_duty AND located_at>clock_timestamp()-interval '30 seconds'`,
    [id, user.id, vehicle, decision],
  );
  if (!result.rowCount) fail(409, "Refresh the vehicle position");
  await db.query(
    "UPDATE standby_orders SET outcome='assigned',ended_at=now() WHERE vehicle=$1 AND outcome IS NULL",
    [vehicle],
  );
  return [
    vehicle,
    chosen.trip
      ? Math.ceil(chosen.trip.seconds / 60) + " min by road"
      : "ETA unavailable",
    best ? "Fastest eligible " + best : "Manual dispatch",
    reason,
  ]
    .filter(Boolean)
    .join(" / ");
}
export async function destinations(db, id, resource) {
  const origin = await scene(db, id);
  const { rows } = await db.query(
    `SELECT id,name,beds,icu,ventilators,services,floor(extract(epoch FROM now()-updated_at))::int age_seconds,updated_at>now()-interval '15 minutes' fresh,ST_X(location::geometry) lng,ST_Y(location::geometry) lat FROM hospitals`,
  );
  return rank(
    rows.map((h) => ({
      ...h,
      samePin: h.lng === origin.lng && h.lat === origin.lat,
      blocked: !h.services.includes(resource)
        ? ["Service unavailable here"]
        : !h.fresh
          ? ["Confirm capacity"]
          : !h[resource]
            ? ["No capacity"]
            : [],
    })),
    [origin.lng, origin.lat],
    "hospital",
  );
}
// Resolve a witness privately. Never return the root, units or route to a reporter.
export async function publicEta(item) {
  if (
    ![
      "Assigned",
      "Acknowledged",
      "En route",
      "Transporting",
      "Response in progress",
    ].includes(item.status)
  )
    return;
  const { rows } = await pool.query(
    `SELECT m.id,m.status FROM case_progress cp JOIN incidents m ON coalesce(m.parent_id,m.id)=cp.root
 WHERE cp.id=$1 AND m.status IN ('Assigned','Acknowledged','En route','Transporting')`,
    [item.id],
  );
  const scene = rows.filter((m) => m.status !== "Transporting");
  const candidates = scene.length ? scene : rows;
  if (!candidates.length) return;
  const trips = await Promise.all(candidates.map((m) => arrival(m.id)));
  const seconds = trips.filter(Boolean).map((t) => t.seconds);
  item.eta = seconds.length ? Math.min(...seconds) : null;
  if (item.status === "Response in progress")
    item.etaTarget = scene.length ? "Scene" : "Hospital";
}
export async function arrival(id) {
  const {
    rows: [p],
  } = await pool.query(
    `SELECT ST_X(v.position::geometry) x,ST_Y(v.position::geometry) y,
 ST_X((CASE WHEN i.status='Transporting' THEN h.location ELSE r.location END)::geometry) lng,
 ST_Y((CASE WHEN i.status='Transporting' THEN h.location ELSE r.location END)::geometry) lat
 FROM incidents i JOIN mission_reports r ON r.incident=i.id JOIN assignments a ON a.incident=i.id JOIN vehicles v ON v.code=a.vehicle
 LEFT JOIN referrals f ON f.incident=i.id AND f.status='Transporting' LEFT JOIN hospitals h ON h.id=f.hospital
 WHERE i.id=$1 AND a.released_at IS NULL AND a.issue IS NULL AND v.located_at>now()-interval '30 seconds'`,
    [id],
  );
  return p ? route([p.x, p.y], [p.lng, p.lat]) : null;
}
export function allocation(app, { fail, io }) {
  app.post("/registry", async ({ user, body }, res) => {
    if (user.role !== "admin") fail(403, "Administrator required");
    const accounts = await transaction(async (db) => {
      const created = await register(db, body);
      await db.query(
        "INSERT INTO audit_log(actor,action,details) VALUES($1,'Registered simulation resource',$2)",
        [user.id, { name: body.kind === "unit" ? body.code : body.name }],
      );
      return created;
    });
    io.to(["audit", "dispatch", "inventory"]).emit("refresh");
    res.json({ accounts });
  });
  app.get("/plans/:id", async ({ params, user, query }, res) => {
    const id = z.coerce.number().int().positive().parse(params.id);
    if (user.role === "dispatcher" && !query.resource) {
      const start = performance.now();
      const rows = await units(pool, id);
      return res.json(
        query.impact === "1" ? await assess(pool, id, rows, start) : rows,
      );
    }
    if (!["dispatcher", "paramedic"].includes(user.role))
      fail(403, "Access denied");
    const allowed = await pool.query(
      "SELECT FROM assignments a JOIN vehicles v ON a.vehicle=v.code WHERE a.incident=$1 AND a.released_at IS NULL AND ($2='dispatcher' OR v.paramedic=$3)",
      [id, user.role, user.id],
    );
    if (!allowed.rowCount) fail(403, "Assigned crew only");
    res.json(
      await destinations(
        pool,
        id,
        z.enum(["beds", "icu", "ventilators"]).parse(query.resource),
      ),
    );
  });
}
