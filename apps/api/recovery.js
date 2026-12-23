import { z } from "zod";
import { pool, transaction } from "./db.js";
import { escalationSeconds } from "../../packages/contracts/index.js";

// Inbox rows double as the outbox. Socket hints carry only a stable ID.
export async function notify(
  db,
  kind,
  source,
  incident,
  vehicle = null,
  recipient = null,
) {
  await db.query(
    `INSERT INTO notifications(recipient,kind,source,incident,vehicle)
 SELECT id,$1,$2,$3,$4 FROM users WHERE CASE WHEN $5::int IS NULL THEN role='dispatcher' ELSE id=$5 END
 ON CONFLICT(recipient,source) DO NOTHING`,
    [kind, source, incident, vehicle, recipient],
  );
}
export async function inbox(user) {
  if (!["dispatcher", "driver"].includes(user.role)) return {};
  const { rows } = await pool.query(
    "SELECT id,kind,created_at,incident,vehicle FROM notifications WHERE recipient=$1 AND read_at IS NULL ORDER BY id DESC LIMIT 50",
    [user.id],
  );
  return { notifications: rows };
}
async function deliver(io) {
  await pool.query(
    `INSERT INTO notifications(recipient,kind,source,incident,vehicle)
 SELECT u.id,n.* FROM users u CROSS JOIN (
 SELECT 'Acknowledgement overdue' kind, 'late:'||a.id source,a.incident,a.vehicle FROM assignments a
 WHERE a.released_at IS NULL AND a.issue IS NULL AND a.acknowledged_at IS NULL AND a.assigned_at<=now()-$1*interval '1 second'
 UNION ALL
 SELECT 'Waiting for a vehicle','waiting:'||i.id||':'||coalesce(last.id,0),i.id,NULL FROM incidents i
 LEFT JOIN LATERAL (SELECT id,released_at FROM assignments WHERE incident=i.id ORDER BY id DESC LIMIT 1) last ON true
 WHERE i.status='Verified' AND coalesce(last.released_at,i.verified_at)<=now()-$1*interval '1 second'
 UNION ALL
 SELECT 'Stale vehicle position','stale:'||v.code||':'||extract(epoch FROM v.located_at),a.incident,v.code FROM vehicles v
 LEFT JOIN assignments a ON a.vehicle=v.code AND a.released_at IS NULL
 WHERE v.on_duty AND v.located_at<=now()-interval '30 seconds'
 ) n WHERE u.role='dispatcher' ON CONFLICT(recipient,source) DO NOTHING`,
    [escalationSeconds],
  );
  const { rows } =
    await pool.query(`UPDATE notifications SET retry_at=now()+interval '15 seconds'
 WHERE id IN (SELECT id FROM notifications WHERE read_at IS NULL AND retry_at<=now() ORDER BY retry_at LIMIT 500 FOR UPDATE SKIP LOCKED)
 RETURNING recipient,id`);
  const audiences = new Map();
  for (const { recipient, id } of rows) {
    if (!audiences.has(recipient)) audiences.set(recipient, []);
    audiences.get(recipient).push(id);
  }
  for (const [recipient, ids] of audiences)
    io.to("user:" + recipient).emit("inbox", ids);
}
export function recovery(app, { io, fail }) {
  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await deliver(io);
    } catch (e) {
      console.error("Inbox refresh failed", e.code);
    } finally {
      running = false;
    }
  }, 3000);
  timer.unref();
  app.post("/notifications/:id/read", async ({ user, params }, res) => {
    const id = z.coerce
      .number()
      .int()
      .positive()
      .max(2147483647)
      .parse(params.id);
    const result = await pool.query(
      "UPDATE notifications SET read_at=coalesce(read_at,now()) WHERE id=$1 AND recipient=$2",
      [id, user.id],
    );
    if (!result.rowCount) fail(404, "Notification unavailable");
    io.to("user:" + user.id).emit("refresh");
    res.sendStatus(204);
  });
  app.post("/assignments/:id/:action", async ({ user, params, body }, res) => {
    const id = z.coerce
      .number()
      .int()
      .positive()
      .max(2147483647)
      .parse(params.id);
    const action = z
      .enum(["decline", "breakdown", "release"])
      .parse(params.action);
    const release = action === "release";
    if (user.role !== (release ? "dispatcher" : "driver"))
      fail(403, "Permission denied");
    const note = z.string().trim().min(4).max(160).parse(body?.reason);
    const result = await transaction(async (db) => {
      const {
        rows: [a],
      } = await db.query(
        `SELECT a.*,i.status,v.driver,v.paramedic FROM assignments a JOIN incidents i ON i.id=a.incident
 JOIN vehicles v ON v.code=a.vehicle WHERE a.id=$1 FOR UPDATE OF i,a`,
        [id],
      );
      if (!a || (!release && a.driver !== user.id))
        fail(403, "Permission denied");
      const issue = action === "decline" ? "Declined" : "Breakdown";
      if (
        release
          ? a.released_by === user.id && a.release_note === note
          : a.issue === issue && a.issue_note === note
      )
        return a;
      if (
        a.released_at ||
        !["Assigned", "Acknowledged", "En route"].includes(a.status)
      )
        fail(409, "Assignment changed");
      if (release) {
        await db.query(
          "UPDATE assignments SET released_at=now(),released_by=$2,release_note=$3 WHERE id=$1",
          [id, user.id, note],
        );
        await db.query("UPDATE incidents SET status='Verified' WHERE id=$1", [
          a.incident,
        ]);
        if (a.issue === "Breakdown") {
          await db.query(
            "UPDATE vehicles SET on_duty=false,position=null,located_at=null,gps=false,accuracy=null WHERE code=$1",
            [a.vehicle],
          );
          await db.query(
            "UPDATE shifts SET ended_at=now() WHERE vehicle=$1 AND ended_at IS NULL",
            [a.vehicle],
          );
        }
        await notify(
          db,
          "Mission released",
          "release:" + id,
          a.incident,
          a.vehicle,
          a.driver,
        );
      } else {
        if (a.issue || (action === "decline" && a.status !== "Assigned"))
          fail(409, "Assignment changed");
        await db.query(
          "UPDATE assignments SET issue=$2,issue_note=$3,issue_at=now() WHERE id=$1",
          [id, issue, note],
        );
        await notify(db, issue, "issue:" + id, a.incident, a.vehicle);
      }
      await db.query(
        "INSERT INTO events(incident,actor,status,detail) VALUES($1,$2,$3,$4)",
        [
          a.incident,
          user.id,
          release ? "Verified" : a.status,
          a.vehicle + " / " + (release ? "Released" : issue) + " / " + note,
        ],
      );
      return a;
    });
    io.to([
      "dispatch",
      "audit",
      "user:" + result.driver,
      "user:" + result.paramedic,
    ]).emit("refresh");
    res.json({ assignment: id });
  });
}
