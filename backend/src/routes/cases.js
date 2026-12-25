import { z } from "zod";
import { pool, transaction } from "../config/db.js";

export async function reviewQueue() {
  const { rows } =
    await pool.query(`SELECT p.*,coalesce(r.decision,'pending') decision FROM possible_duplicates p
 LEFT JOIN duplicate_reviews r USING(witness,original)
 UNION ALL SELECT w.id,o.id,round(ST_Distance(a.location,b.location))::int,
 round(extract(epoch from w.created_at-o.created_at))::int,a.category,a.landmark,b.landmark,a.casualties,b.casualties,'merge'
 FROM incidents w JOIN mission_reports a ON a.incident=w.id JOIN incidents o ON o.id=w.merged_into JOIN mission_reports b ON b.incident=o.id
 ORDER BY witness DESC`);
  return rows;
}
export function reviews(app, { io, fail }) {
  app.post("/reviews", async ({ user, body }, res) => {
    if (user.role !== "dispatcher") fail(403, "Dispatcher access required");
    const id = z.number().int().positive();
    const { witness, original, decision } = z
      .object({
        witness: id,
        original: id,
        decision: z.enum(["merge", "separate", "undo"]),
      })
      .parse(body);
    if (witness <= original) fail(400, "Use the earlier report as original");
    const citizen = await transaction(async (db) => {
      const { rows } = await db.query(
        "SELECT id,merged_into FROM incidents WHERE id IN ($1,$2) ORDER BY id FOR UPDATE",
        [original, witness],
      );
      if (rows.length !== 2) fail(404, "Report unavailable");
      if (decision === "undo") {
        if (rows[1].merged_into !== original) fail(409, "No matching link");
      } else if (
        !(
          await db.query(
            "SELECT FROM possible_duplicates WHERE witness=$1 AND original=$2",
            [witness, original],
          )
        ).rowCount
      )
        fail(409, "Reports no longer eligible");
      await db.query("UPDATE incidents SET merged_into=$2 WHERE id=$1", [
        witness,
        decision === "merge" ? original : null,
      ]);
      await db.query(
        `INSERT INTO duplicate_reviews(witness,original,decision,reviewer) VALUES($1,$2,$3,$4)
 ON CONFLICT(witness,original) DO UPDATE SET decision=excluded.decision,reviewer=excluded.reviewer,reviewed_at=now()`,
        [witness, original, decision, user.id],
      );
      await db.query(
        "INSERT INTO audit_log(actor,action,details) VALUES($1,$2,$3)",
        [user.id, "Duplicate review / " + decision, { witness, original }],
      );
      return (
        await db.query("SELECT citizen FROM reports WHERE incident=$1", [
          witness,
        ])
      ).rows[0].citizen;
    });
    io.to(["dispatch", "audit", "user:" + citizen]).emit("refresh");
    res.json({ witness, original, decision });
  });
}
export async function split(db, id, user, count, fail) {
  const report = (
    await db.query("SELECT casualties FROM reports WHERE incident=$1", [id])
  ).rows[0];
  if (!report) fail(409, "Report unavailable");
  const total = z
    .number()
    .int()
    .min(1)
    .max(99)
    .parse(count ?? report.casualties);
  await db.query(
    `WITH added AS (
 INSERT INTO incidents(parent_id,status,slot,needs,verified_at,verified_by)
 SELECT i.id,'Verified',n,i.needs,now(),$2 FROM incidents i CROSS JOIN generate_series(2,$3::int) n WHERE i.id=$1 RETURNING id)
 INSERT INTO events(incident,status,actor,detail) SELECT id,'Verified',$2,'Additional casualty mission' FROM added`,
    [id, user.id, total],
  );
  return "Confirmed casualty count " + total;
}
