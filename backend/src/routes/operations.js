import { setTimeout } from "node:timers";
import { publicEta } from "./allocation.js";
import { audit } from "./coordination.js";
import { createHash } from "node:crypto";
import { z } from "zod";
import { pool, transaction } from "../config/db.js";
import {
  areas,
  categories,
  bounds,
  covers,
} from "../../../shared/contracts/index.js";

const point = z.tuple([
  z.number().min(bounds[0]).max(bounds[2]),
  z.number().min(bounds[1]).max(bounds[3]),
]);
const report = z.object({
  requestId: z.uuid(),
  category: z.enum(categories),
  landmark: z.string().trim().min(1).max(80),
  casualties: z.number().int().min(1).max(99),
  point: point.optional(),
});
export const digest = (key) =>
  createHash("sha256")
    .update(
      z
        .string()
        .regex(/^[a-f0-9]{64}$/)
        .parse(key),
    )
    .digest("hex");

export function publicRoutes(app, { fail, change, redis }) {
  app.post("/guest/reports", async (req, res) => {
    const key = "guest:" + process.env.POSTGRES_DB + ":" + req.ip;
    const n = await redis.incr(key);
    if (n === 1) await redis.expire(key, 60);
    if (n > 20) fail(429, "Try again in a minute");
    await submit(
      req.body,
      { id: null },
      digest(req.body?.key),
      res,
      change,
      fail,
    );
  });
  app.post("/guest/track", async (req, res) => {
    const {
      rows: [row],
    } = await pool.query(
      `SELECT i.id,i.public_status status,(c.requested_at IS NOT NULL AND c.answer IS NULL AND i.root=i.id AND i.public_status='Reported') clarification FROM reports r JOIN case_progress i ON i.id=r.incident LEFT JOIN report_reviews c ON c.incident=r.incident WHERE tracking_hash=$1 AND expires_at>now()`,
      [digest(req.body?.key)],
    );
    if (!row) fail(404, "Invalid or expired tracking link");
    if (!row.clarification) delete row.clarification;
    await publicEta(row);
    res.json(row);
  });
}

export async function submit(body, user, key, res, change, fail) {
  const data = report.parse(body);
  const { requestId, category, landmark, casualties } = data;
  const coords = point.parse(data.point ?? areas[landmark]);
  await change(res, user, async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", [requestId]);
    const {
      rows: [prev],
    } = await db.query(
      "SELECT incident,citizen,tracking_hash FROM reports WHERE id=$1",
      [requestId],
    );
    if (prev) {
      if (prev.citizen !== user.id || prev.tracking_hash !== key)
        fail(409, "Request already used");
      return { id: prev.incident, existing: true };
    }
    const {
      rows: [{ id }],
    } = await db.query("INSERT INTO incidents DEFAULT VALUES RETURNING id");
    await db.query(
      `INSERT INTO reports(id,citizen,incident,category,landmark,location,casualties,tracking_hash,expires_at)
 VALUES($1,$2,$3,$4,$5,ST_SetSRID(ST_MakePoint($6,$7),4326),$8,$9,CASE WHEN $9::text IS NOT NULL THEN now()+interval '24 hours' END)`,
      [requestId, user.id, id, category, landmark, ...coords, casualties, key],
    );
    return { id };
  });
}
export async function fleet(user) {
  if (!["dispatcher", "driver"].includes(user.role)) return [];
  return (
    await pool.query(
      `SELECT o.id standby_id,t.name standby,v.code,v.on_duty,v.located_at,s.started_at,v.gps,v.accuracy,s.id AS shift,
 (v.on_duty AND (v.located_at IS NULL OR v.located_at<=now()-interval '30 seconds')) stale,
 ST_X(v.position::geometry) lng, ST_Y(v.position::geometry) lat,
 CASE WHEN NOT v.on_duty THEN 'Off duty' WHEN a.id IS NOT NULL THEN 'Busy' WHEN v.located_at IS NULL OR v.located_at<=now()-interval '30 seconds' THEN 'Stale' ELSE 'Available' END AS state
 FROM vehicles v LEFT JOIN shifts s ON s.vehicle=v.code AND s.ended_at IS NULL
 LEFT JOIN standby_orders o ON o.vehicle=v.code AND o.outcome IS NULL LEFT JOIN standby_sites t ON t.id=o.site
 LEFT JOIN assignments a ON a.vehicle=v.code AND a.released_at IS NULL
 WHERE $1='dispatcher' OR v.driver=$2 ORDER BY v.code`,
      [user.role, user.id],
    )
  ).rows;
}

export function shifts(app, { fail, io }) {
  // Coalesce bursts after commit without delaying a driver's own confirmation.
  let dispatchTimer;
  app.post(
    "/shift/:action",
    async ({ user, body, params, receivedAt }, res) => {
      if (user.role !== "driver") fail(403, "Driver access required");
      const action = z.enum(["start", "move", "end"]).parse(params.action);
      await transaction(async (db) => {
        const {
          rows: [v],
        } = await db.query(
          "SELECT * FROM vehicles WHERE driver=$1 FOR UPDATE",
          [user.id],
        );
        if (!v || v.on_duty === (action === "start"))
          fail(409, "Check vehicle and shift status");
        if (action === "end") {
          if (
            (
              await db.query(
                "SELECT FROM assignments WHERE vehicle=$1 AND released_at IS NULL",
                [v.code],
              )
            ).rowCount
          )
            fail(409, "Finish the mission before ending duty");
          await db.query(
            "UPDATE standby_orders SET outcome='ended',ended_at=now() WHERE vehicle=$1 AND outcome IS NULL",
            [v.code],
          );
          await db.query(
            "UPDATE shifts SET ended_at=now() WHERE vehicle=$1 AND ended_at IS NULL",
            [v.code],
          );
          await db.query(
            "UPDATE vehicles SET on_duty=false,position=null,located_at=null,gps=false,accuracy=null WHERE code=$1",
            [v.code],
          );
        } else {
          const coords = point.parse(body?.point);
          if (action === "move" && body.sampledAt !== undefined) {
            const { sampledAt, accuracy, shift } = z
              .object({
                sampledAt: z.number().int().positive().max(8640000000000000),
                accuracy: z.number().nonnegative().max(100000),
                shift: z.number().int().positive(),
              })
              .parse(body);
            const result = await db.query(
              `UPDATE vehicles SET position=ST_SetSRID(ST_MakePoint($2,$3),4326),located_at=to_timestamp($4/1000.0),accuracy=$5,gps=true
 WHERE code=$1 AND (located_at IS NULL OR located_at<to_timestamp($4/1000.0)) AND to_timestamp($4/1000.0) BETWEEN now()-interval '30 seconds' AND clock_timestamp()
 AND EXISTS (SELECT FROM shifts WHERE id=$6 AND vehicle=$1 AND ended_at IS NULL AND started_at<=to_timestamp($4/1000.0))`,
              [v.code, ...coords, sampledAt, accuracy, shift],
            );
            if (!result.rowCount)
              fail(409, "Position is outdated or shift changed");
            return;
          }
          if (action === "start") {
            if (!covers(user.area, coords[0]))
              fail(403, "Outside service area");
            if (
              (
                await db.query(
                  "SELECT FROM users WHERE id IN ($1,$2) AND NOT enabled",
                  [v.driver, v.paramedic],
                )
              ).rowCount
            )
              fail(409, "Crew account suspended");
          }
          if (action === "start")
            await db.query("INSERT INTO shifts(vehicle,driver) VALUES($1,$2)", [
              v.code,
              user.id,
            ]);
          await db.query(
            "UPDATE vehicles SET on_duty=true,gps=false,accuracy=null,position=ST_SetSRID(ST_MakePoint($2,$3),4326),located_at=now() WHERE code=$1",
            [v.code, ...coords],
          );
        }
        if (action !== "move")
          await audit(db, user, "Shift " + action, { unit: v.code });
      });
      if (action === "move") {
        io.to("user:" + user.id).emit("refresh");
        dispatchTimer ??= setTimeout(() => {
          dispatchTimer = null;
          io.to("dispatch").emit("refresh");
        }, 80);
      } else io.to(["dispatch", "audit", "user:" + user.id]).emit("refresh");
      res.json({ fleet: await fleet(user), receivedAt });
    },
  );
}
