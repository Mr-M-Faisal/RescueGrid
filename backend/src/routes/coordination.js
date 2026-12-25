import { notify } from "./recovery.js";
import { directory, destinations } from "./allocation.js";
import { summary } from "../services/routing.js";
import { z } from "zod";
import { pool, transaction } from "../config/db.js";

import { hospitalServices } from "../../../shared/contracts/index.js";
const resources = z.enum(hospitalServices);
const workflow = {
  depart: ["driver", "Acknowledged", "En route"],
  scene: ["driver", "En route", "At scene"],
  refer: ["paramedic", "At scene", "Referral pending"],
  decline: ["hospital", "Referral pending", "At scene"],
  accept: ["hospital", "Referral pending", "Accepted"],
  transport: ["driver", "Accepted", "Transporting"],
  arrive: ["driver", "Transporting", "At hospital"],
  handover: ["paramedic", "At hospital", "Handover pending"],
  receive: ["hospital", "Handover pending", "Completed"],
  noTransport: ["paramedic", "At scene", "Completed"],
  ready: ["driver", "Completed", "Closed"],
};
export async function audit(db, user, action, details) {
  await db.query(
    "INSERT INTO audit_log(actor,action,details) VALUES($1,$2,$3)",
    [user.id, action, details],
  );
}
export async function overview(user) {
  if (user.role === "admin") {
    const { rows } = await pool.query(`SELECT * FROM (
 SELECT e.occurred_at,u.role,e.actor,e.status AS action,jsonb_build_object('incident',e.incident,'detail',e.detail) AS details
 FROM events e LEFT JOIN users u ON e.actor=u.id UNION ALL
 SELECT a.occurred_at,u.role,a.actor,a.action,a.details FROM audit_log a JOIN users u ON a.actor=u.id
 ) history ORDER BY occurred_at DESC LIMIT 100`);
    return { audit: rows, registry: await directory() };
  }
  if (!["dispatcher", "paramedic", "hospital"].includes(user.role)) return {};
  const { rows } = await pool.query(
    `SELECT h.*,ST_X(h.location::geometry) lng,ST_Y(h.location::geometry) lat,
 floor(extract(epoch FROM now()-h.updated_at))::int age_seconds,coalesce(updated_at>now()-interval '15 minutes',false) fresh,
 (SELECT count(*) FROM referrals WHERE hospital=h.id AND status IN ('Accepted','Transporting')) reserved
 FROM hospitals h WHERE $1!='hospital' OR h.id=$2 ORDER BY h.id`,
    [user.role, user.hospital],
  );
  return { hospitals: rows };
}
const number = z.number().int().min(0).max(999);
const reason = z.string().trim().min(3).max(100);
export function coordinate(app, { io, fail, change }) {
  app.post("/capacity/:id/request", async ({ user, params, body }, res) => {
    if (!["dispatcher", "paramedic"].includes(user.role))
      fail(403, "Access denied");
    const id = z.coerce.number().int().positive().parse(params.id);
    const revision = z.number().int().nonnegative().parse(body?.revision);
    await transaction(async (db) => {
      const current = await db.query(
        "SELECT id FROM hospitals WHERE id=$1 AND revision=$2 AND (updated_at IS NULL OR updated_at<=clock_timestamp()-interval '15 minutes') FOR UPDATE",
        [id, revision],
      );
      if (!current.rowCount)
        fail(409, "Capacity changed. Reload and review current counts.");
      const staff = await db.query(
        "SELECT id FROM account_access WHERE hospital=$1 AND role='hospital' AND enabled",
        [id],
      );
      if (!staff.rowCount) fail(409, "No facility assigned.");
      for (const recipient of staff.rows)
        await notify(
          db,
          "Confirm hospital capacity",
          "capacity:" + id + ":" + revision,
          null,
          null,
          recipient.id,
        );
    });
    io.to("hospital:" + id).emit("refresh");
    res.sendStatus(204);
  });
  app.post("/capacity", async ({ user, body }, res) => {
    if (user.role !== "hospital") fail(403, "Hospital access required");
    const data = z
      .object({
        beds: number,
        icu: number,
        ventilators: number,
        services: z
          .array(resources)
          .max(3)
          .refine((s) => new Set(s).size === s.length)
          .optional(),
        revision: z.number().int().nonnegative(),
      })
      .parse(body);
    await transaction(async (db) => {
      const result = await db.query(
        "UPDATE hospitals SET beds=$1,icu=$2,ventilators=$3,services=coalesce($6,services),updated_at=now(),revision=revision+1 WHERE id=$4 AND revision=$5",
        [
          data.beds,
          data.icu,
          data.ventilators,
          user.hospital,
          data.revision,
          data.services,
        ],
      );
      if (!result.rowCount)
        fail(409, "Capacity changed. Reload and review current counts.");
      await db.query(
        "UPDATE notifications SET read_at=now() WHERE source=$1 AND read_at IS NULL",
        ["capacity:" + user.hospital + ":" + data.revision],
      );
      await audit(db, user, "Capacity published", data);
    });
    io.to(["hospital:" + user.hospital, "inventory", "dispatch", "audit"]).emit(
      "refresh",
    );
    res.json(await overview(user));
  });
  app.post("/missions/:id/:action", async ({ user, body, params }, res) => {
    const id = z.coerce
      .number()
      .int()
      .positive()
      .max(2147483647)
      .parse(params.id);
    const action = z.enum(Object.keys(workflow)).parse(params.action);
    const [role, from, to] = workflow[action];
    if (user.role !== role) fail(403, "Permission denied");
    await change(res, user, async (db) => {
      const {
        rows: [caseRow],
      } = await db.query(
        `SELECT i.status,v.driver,v.paramedic,a.issue,a.id AS assignment FROM incidents i JOIN assignments a ON a.incident=i.id JOIN vehicles v ON v.code=a.vehicle WHERE i.id=$1 AND a.released_at IS NULL FOR UPDATE OF i`,
        [id],
      );
      if (!caseRow || (role !== "hospital" && caseRow[role] !== user.id))
        fail(403, "Not assigned to this case");
      if (
        caseRow.issue ||
        caseRow.status !== from ||
        (role === "driver" && body?.assignment !== caseRow.assignment)
      )
        fail(409, "Mission changed. Review the current stage.");
      let detail = null;
      if (action === "refer") {
        const data = z
          .object({
            hospital: z.number().int().positive(),
            resource: resources,
          })
          .parse(body);
        const choices = await destinations(db, id, data.resource);
        const selected = choices.find((h) => h.id === data.hospital);
        if (!selected || selected.blocked.length)
          fail(409, "Confirm current free capacity at the destination");
        const best = choices[0]?.trip ? choices[0].name : null;
        const result = await db.query(
          `INSERT INTO referrals(incident,hospital,resource,requested_by,status,expires_at,recommendation)
 SELECT $1,id,$2,$3,'Pending',now()+interval '10 minutes',$5 FROM hospitals WHERE id=$4 AND updated_at>clock_timestamp()-interval '15 minutes' AND ${data.resource}>0 AND $2=ANY(services) FOR SHARE`,
          [
            id,
            data.resource,
            user.id,
            data.hospital,
            { best, candidates: summary(choices) },
          ],
        );
        if (!result.rowCount) fail(409, "Capacity changed");
        detail =
          "Requested " +
          data.resource +
          " at " +
          selected.name +
          " / " +
          (selected.trip
            ? Math.ceil(selected.trip.seconds / 60) + " min by road"
            : "ETA unavailable");
      } else if (action === "noTransport") {
        detail = "No transport: " + reason.parse(body?.reason);
      } else if (action === "ready") {
        await db.query(
          "UPDATE assignments SET released_at=now() WHERE incident=$1 AND released_at IS NULL",
          [id],
        );
        detail = "Driver confirmed readiness";
      } else if (
        ["accept", "decline", "transport", "handover", "receive"].includes(
          action,
        )
      ) {
        const {
          rows: [ref],
        } = await db.query(
          `SELECT r.*,h.manager,r.expires_at<=clock_timestamp() expired FROM referrals r JOIN hospitals h ON r.hospital=h.id
 WHERE r.incident=$1 AND r.status IN ('Pending','Accepted','Transporting') FOR UPDATE OF r`,
          [id],
        );
        if (!ref || (role === "hospital" && ref.hospital !== user.hospital))
          fail(403, "Referral unavailable");
        if (ref.id !== body?.referral || ref.expired)
          fail(409, "Referral changed or expired");
        if (action === "accept" || action === "decline") {
          const accepted = action === "accept";
          const note = accepted ? null : reason.parse(body.reason);
          if (accepted) {
            const key = resources.parse(ref.resource);
            const held = await db.query(
              `UPDATE hospitals SET ${key}=${key}-1,revision=revision+1 WHERE id=$1 AND '${key}'=ANY(services) AND ${key}>0 AND updated_at>clock_timestamp()-interval '15 minutes'`,
              [ref.hospital],
            );
            if (!held.rowCount)
              fail(409, "Publish fresh, available capacity before accepting");
          }
          await db.query(
            `UPDATE referrals SET status=$1,decision_by=$2,decision_at=now(),reason=$3,expires_at=CASE WHEN $1='Accepted' THEN now()+interval '10 minutes' END WHERE id=$4`,
            [accepted ? "Accepted" : "Declined", user.id, note, ref.id],
          );
          if (!accepted)
            await notify(db, "Referral declined", "decline:" + ref.id, id);
          detail = accepted ? "Reserved " + ref.resource : "Declined: " + note;
        } else if (action === "transport") {
          await db.query(
            "UPDATE referrals SET status='Transporting',expires_at=null WHERE id=$1",
            [ref.id],
          );
        } else if (action === "handover") {
          const reference = z
            .string()
            .regex(/^SIM-[A-Z0-9-]{1,32}$/)
            .parse(body.reference);
          await db.query(
            "INSERT INTO handovers(referral,reference,paramedic) VALUES($1,$2,$3)",
            [ref.id, reference, user.id],
          );
          detail = reference;
        } else {
          await db.query(
            "UPDATE handovers SET received_by=$1,received_at=now() WHERE referral=$2",
            [user.id, ref.id],
          );
          await db.query("UPDATE referrals SET status='Received' WHERE id=$1", [
            ref.id,
          ]);
          detail = "Hospital confirmed receipt";
        }
      }
      await db.query("UPDATE incidents SET status=$1 WHERE id=$2", [to, id]);
      return { id, detail };
    });
  });
  const timer = setInterval(async () => {
    try {
      const { rows } = await pool.query(
        "SELECT incident FROM referrals WHERE expires_at<=now()",
      );
      for (const row of rows) {
        const audiences = await expire(row.incident);
        if (audiences)
          io.to([
            "dispatch",
            "inventory",
            "hospital:" + audiences.hospital,
            "user:" + audiences.paramedic,
            "audit",
            "user:" + audiences.driver,
            "user:" + audiences.citizen,
            ...audiences.linked.map((id) => "user:" + id),
          ]).emit("refresh");
      }
    } catch (e) {
      console.error("Referral expiry failed", e.code);
    }
  }, 5000);
  timer.unref();
}
async function expire(id) {
  return transaction(async (db) => {
    const {
      rows: [audiences],
    } = await db.query(
      `SELECT v.driver,v.paramedic,r.citizen,ARRAY(SELECT w.citizen FROM incidents x JOIN reports w ON w.incident=x.id WHERE x.merged_into=coalesce(i.parent_id,i.id) AND w.citizen IS NOT NULL) linked FROM incidents i JOIN mission_reports r ON r.incident=i.id JOIN assignments a ON a.incident=i.id JOIN vehicles v ON v.code=a.vehicle WHERE i.id=$1 AND a.released_at IS NULL FOR UPDATE OF i`,
      [id],
    );
    const {
      rows: [ref],
    } = await db.query(
      "SELECT * FROM referrals WHERE incident=$1 AND expires_at<=now() FOR UPDATE",
      [id],
    );
    if (!ref) return;
    if (ref.status === "Accepted") {
      const key = resources.parse(ref.resource);
      await db.query(
        `UPDATE hospitals SET ${key}=${key}+1,revision=revision+1 WHERE id=$1`,
        [ref.hospital],
      );
    }
    await db.query(
      "UPDATE referrals SET status='Expired',expired_at=now(),expires_at=null WHERE id=$1",
      [ref.id],
    );
    await db.query("UPDATE incidents SET status='At scene' WHERE id=$1", [id]);
    await db.query(
      "INSERT INTO events(incident,status,detail) VALUES($1,'At scene','Referral expired')",
      [id],
    );
    await notify(db, "Referral expired", "expiry:" + ref.id, id);
    return { ...audiences, hospital: ref.hospital };
  });
}
