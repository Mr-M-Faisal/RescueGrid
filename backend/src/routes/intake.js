import { z } from "zod";
import { areas, reviewOnly } from "../../../shared/contracts/index.js";
import { pool, transaction } from "../config/db.js";
import { digest } from "./operations.js";

const place = z.enum(Object.keys(areas));
const idSchema = z.coerce.number().int().positive().max(2147483647);

export async function deskReview() {
  const sites = await pool.query(
    "SELECT name,lng,lat FROM standby_sites WHERE enabled ORDER BY id",
  );
  const failures =
    await pool.query(`SELECT r.id,r.incident,r.status,r.resource,h.name,r.reason,
 coalesce(r.expired_at,r.decision_at,r.requested_at) occurred_at,i.status stage
 FROM referrals r JOIN hospitals h ON h.id=r.hospital JOIN incidents i ON i.id=r.incident
 WHERE r.status IN ('Expired','Declined') AND r.reviewed_at IS NULL ORDER BY occurred_at DESC,r.id DESC`);
  return { stations: sites.rows, failures: failures.rows };
}

export function intake(app, { fail, io, guest = false }) {
  app.post(
    guest ? "/guest/answer" : "/intake/:id/:action",
    async ({ body, params, user }, res) => {
      const action = guest
        ? "answer"
        : z.enum(["answer", "ask", "correct", "close"]).parse(params.action);
      if (
        !guest &&
        user.role !== (action === "answer" ? "citizen" : "dispatcher")
      )
        fail(403, "Permission denied");
      const id = idSchema.parse(guest ? body?.id : params.id);
      const key = guest ? digest(body?.key) : null;
      const citizen = await transaction(async (db) => {
        const {
          rows: [row],
        } = await db.query(
          `SELECT r.citizen,r.category,i.status,i.merged_into FROM incidents i JOIN reports r ON r.incident=i.id
 WHERE i.id=$1 AND ($2::boolean OR r.citizen=$3 OR (r.tracking_hash=$4 AND r.expires_at>clock_timestamp())) FOR UPDATE OF i`,
          [id, action !== "answer", guest ? null : user.id, key],
        );
        if (!row) fail(404, "Report unavailable");
        const {
          rows: [review],
        } = await db.query("SELECT * FROM report_reviews WHERE incident=$1", [
          id,
        ]);
        const actor = user?.id ?? null;
        if (action === "close" && !reviewOnly.includes(row.category))
          fail(409, "Review-only category required");
        const location = ["answer", "correct"].includes(action)
          ? place.parse(body?.landmark)
          : null;
        if (
          (action === "ask" && review?.requested_by) ||
          (action === "close" && row.status === "Closed") ||
          (action === "answer" && review?.answer === location) ||
          (action === "correct" && review?.landmark === location)
        )
          return row.citizen;
        if (row.status !== "Reported" || row.merged_into)
          fail(409, "Case changed. Check the queue.");
        let detail;
        if (action === "ask") {
          await db.query(
            "INSERT INTO report_reviews(incident,requested_by,requested_at) VALUES($1,$2,now()) ON CONFLICT(incident) DO UPDATE SET requested_by=$2,requested_at=now()",
            [id, actor],
          );
          detail = "Landmark clarification requested";
        } else if (action === "answer") {
          if (!review?.requested_by || review.answer)
            fail(409, "No pending question");
          await db.query(
            "UPDATE report_reviews SET answer=$2,answered_at=now() WHERE incident=$1",
            [id, location],
          );
          detail = "Landmark clarification received";
        } else if (action === "correct") {
          if ((body.previous ?? null) !== (review?.landmark ?? null))
            fail(409, "Case changed. Check the queue.");
          await db.query(
            `INSERT INTO report_reviews(incident,corrected_by,corrected_at,landmark,location)
 VALUES($1,$2,now(),$3,ST_SetSRID(ST_MakePoint($4,$5),4326))
 ON CONFLICT(incident) DO UPDATE SET corrected_by=$2,corrected_at=now(),landmark=$3,location=excluded.location`,
            [id, actor, location, ...areas[location]],
          );
          detail = "Location corrected to " + location;
        } else {
          await db.query("UPDATE incidents SET status='Closed' WHERE id=$1", [
            id,
          ]);
          detail = "Review complete without dispatch";
        }
        await db.query(
          "INSERT INTO events(incident,actor,status,detail) VALUES($1,$2,$3,$4)",
          [id, actor, action === "close" ? "Closed" : "Reported", detail],
        );
        return row.citizen;
      });
      io.to([
        "dispatch",
        "audit",
        ...(citizen ? ["user:" + citizen] : []),
      ]).emit("refresh");
      res.json({ id });
    },
  );
  if (guest) return;
  app.post("/referrals/:id/review", async ({ params, user }, res) => {
    if (user.role !== "dispatcher") fail(403, "Dispatcher access required");
    const id = idSchema.parse(params.id);
    await transaction(async (db) => {
      const {
        rows: [r],
      } = await db.query(
        "SELECT incident,reviewed_at FROM referrals WHERE id=$1 AND status IN ('Declined','Expired') FOR UPDATE",
        [id],
      );
      if (!r) fail(409, "Referral unavailable");
      if (r.reviewed_at) return;
      await db.query(
        "UPDATE referrals SET reviewed_at=now(),reviewed_by=$2 WHERE id=$1",
        [id, user.id],
      );
      await db.query(
        "INSERT INTO audit_log(actor,action,details) VALUES($1,'Referral reviewed',$2)",
        [user.id, { incident: r.incident, referral: id }],
      );
    });
    io.to(["dispatch", "audit"]).emit("refresh");
    res.json({ id });
  });
}
