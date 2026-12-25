import { network } from "../../services/simulation/replay.js";
import { intake, deskReview } from "./intake.js";
import { reviewOnly } from "../../packages/contracts/index.js";
import { recovery, inbox, notify } from "./recovery.js";
import { analytics } from "./analytics.js";
import { standby } from "./standby.js";
import { demand } from "./demand.js";
import { exercises } from "./exercises.js";
import { reviews, reviewQueue, split } from "./cases.js";
import {
  allocation,
  arrival,
  publicEta,
  assign,
  requirements,
} from "./allocation.js";
import { coordinate, overview } from "./coordination.js";
import { setTimeout } from "node:timers";
import express from "express";
import { createServer } from "node:http";
import { matches, signup, manage, directoryData } from "./accounts.js";
import { Server } from "socket.io";
import { createClient } from "redis";
import { z } from "zod";
import pino from "pino";
import { hosted, secret, pool, transaction, random, sessionKey } from "./db.js";
import { publicRoutes, submit, fleet, shifts } from "./operations.js";
const log = pino(),
  app = express();
const { server, origin, host, port } = process.argv.includes("--secure")
  ? await (await import("./secure.js")).secureServer(app)
  : {
      server: createServer(app),
      origin: hosted ? process.env.RG_ORIGIN : "http://127.0.0.1:3000",
      host: hosted ? "0.0.0.0" : "127.0.0.1",
      port: Number(process.env.API_PORT || 4000),
    };
if (hosted) {
  if (!origin?.startsWith("https://") || new URL(origin).origin !== origin)
    throw Error("Canonical HTTPS origin required");
  app.set("trust proxy", 1);
}
const io = new Server(server, {
  cors: { origin },
  allowRequest: (req, done) =>
    done(null, !req.headers.origin || req.headers.origin === origin),
});
const redis = createClient({
  socket: { host: hosted ? "redis" : "127.0.0.1" },
  password: hosted ? secret("cache") : process.env.REDIS_PASSWORD,
  disableOfflineQueue: true,
});
redis.on("error", (e) => log.error(e.code));
pool.on("error", (e) => log.error(e.code));
await redis.connect();
const fail = (status, message) => {
  throw Object.assign(Error(message), { status });
};
app.disable("x-powered-by");
app.use(
  (req, res, next) => {
    req.receivedAt = Date.now();
    res.set({
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    });
    res.on("finish", () =>
      log.info({
        method: req.method,
        status: res.statusCode,
        route: req.route?.path,
        user: hosted ? undefined : req.user?.id,
      }),
    );
    if (req.headers.origin && req.headers.origin !== origin)
      return res.status(403).json({ error: "Origin denied" });
    if (req.method === "OPTIONS") return res.sendStatus(204);
    next();
  },
  express.json({ limit: "8kb" }),
);
app.get("/health", (_, res) =>
  res.json({ service: "RescueGrid", simulation: true }),
);
let draining = false;
app.get("/health/ready", async (_, res) => {
  if (draining) return res.status(503).json({ready:false});
  const { rows } = await pool.query(
    "SELECT postgis_version() AS postgis, current_database() AS database",
  );
  const ping = await redis.ping();
  if (hosted) {
    await pool.query("SELECT id FROM account_access LIMIT 1");
    await network();
    return res.json({ ready: ping === "PONG" });
  }
  res.json({ ...rows[0], redis: ping });
});
signup(app, { redis, io, fail });
app.post("/login", async (req, res) => {
  const { email, password } = z
    .object({ email: z.email(), password: z.string().min(1).max(200) })
    .parse(req.body);
  const key = "attempt:" + process.env.POSTGRES_DB + ":" + req.ip;
  const n = await redis.incr(key);
  if (n === 1) await redis.expire(key, 60);
  if (n > (hosted ? 10 : 60)) fail(429, "Try again in one minute");
  const {
    rows: [u],
  } = await pool.query(
    "SELECT a.*,u.password_hash,s.hours FROM account_access a JOIN users u USING(id) CROSS JOIN account_settings s WHERE lower(a.email)=lower($1) AND a.enabled",
    [email],
  );
  const valid = await matches(
    password,
    u?.password_hash ?? "0".repeat(48) + ":" + "0".repeat(128),
  );
  if (!u || !valid)
    fail(
      401,
      hosted ? "Invalid account or password" : "Check your demo password",
    );
  const token = random(),
    user = {
      id: u.id,
      role: u.role,
      generation: u.generation,
      organization: u.organization,
      organization_name: u.organization_name,
      area: u.area,
    };
  await redis.set(sessionKey(token), JSON.stringify(user), {
    EX: 3600 * u.hours,
  });
  res.json({ token, ...user });
});
async function authenticate(token) {
  if (typeof token !== "string" || token.length !== 48)
    fail(401, "Sign in again");
  const user = JSON.parse(await redis.get(sessionKey(token)));
  if (!user) fail(401, "Sign in again");
  const {
    rows: [current],
  } = await pool.query(
    "SELECT id,role,generation,organization,organization_name,area,hospital FROM account_access WHERE id=$1 AND enabled AND generation=$2 AND role=$3 AND organization IS NOT DISTINCT FROM $4",
    [user.id, user.generation, user.role, user.organization],
  );
  if (!current) fail(401, "Sign in again");
  return current;
}
io.use(async (socket, next) => {
  try {
    socket.data = await authenticate(socket.handshake.auth.token);
    next();
  } catch {
    next(Error("Unauthorized"));
  }
});
io.on("connection", (socket) => {
  const { id, role } = socket.data;
  socket.join(["user:" + id, sessionKey(socket.handshake.auth.token)]);
  if (role === "dispatcher") socket.join("dispatch");
  if (role === "hospital") socket.join("hospital:" + socket.data.hospital);
  if (role === "paramedic") socket.join("inventory");
  if (role === "admin") socket.join("audit");
  const timer = setInterval(async () => {
    try {
      await authenticate(socket.handshake.auth.token);
    } catch {
      socket.disconnect();
    }
  }, 30000);
  socket.on("disconnect", () => clearInterval(timer));
});
publicRoutes(app, { fail, change, redis });
intake(app, { fail, io, guest: true });
app.use(async (req, res, next) => {
  req.token = /^Bearer ([a-f0-9]{48})$/.exec(req.headers.authorization)?.[1];
  req.user = await authenticate(req.token);
  next();
});
manage(app, { redis, io, fail });
intake(app, { fail, io });
recovery(app, { io, fail });
analytics(app, { io, fail });
standby(app, { io, fail });
demand(app, { io, fail });
exercises(app, { io, fail });
reviews(app, { fail, io });
allocation(app, { fail, io });
shifts(app, { fail, io });
coordinate(app, { fail, io, change });
app.post("/logout", async (req, res) => {
  const key = sessionKey(req.token);
  await redis.del(key);
  io.in(key).disconnectSockets(true);
  res.sendStatus(204);
});
app.get("/dashboard/:role", async ({ params, user, query }, res) => {
  if (user.role !== params.role)
    fail(403, "This dashboard belongs to another role");
  const since = z.coerce
    .number()
    .int()
    .min(0)
    .max(2147483647)
    .optional()
    .parse(query.sinceEvent);
  const { rows } = await pool.query(
    `SELECT i.id,CASE WHEN $1='citizen' THEN cp.public_status ELSE i.status END status,
 CASE WHEN $1!='citizen' THEN cp.root END AS root,i.slot,cp.requested,cp.outstanding,cp.active,cp.finished,
 CASE WHEN $1 IN ('driver','dispatcher','paramedic') THEN a.id END assignment,
 CASE WHEN $1 IN ('driver','dispatcher') THEN a.issue END issue,
 CASE WHEN $1='dispatcher' THEN a.issue_note END issue_note,
 CASE WHEN $1='dispatcher' AND i.status!='Closed' THEN a.decision->'review' END dispatch_review,
 CASE WHEN $1='dispatcher' THEN (SELECT max(id) FROM assignments WHERE incident=i.id AND released_by IS NOT NULL) END replaces,
 i.needs,i.created_at,r.category,
 CASE WHEN $1='dispatcher' THEN original.landmark END original_landmark,
 CASE WHEN $1='dispatcher' THEN ST_X(original.location::geometry) END original_lng,
 CASE WHEN $1='dispatcher' THEN ST_Y(original.location::geometry) END original_lat,
 CASE WHEN $1='dispatcher' THEN c.landmark END correction,
 CASE WHEN $1='dispatcher' THEN c.answer END answer,
 ($1 IN ('citizen','dispatcher') AND c.requested_at IS NOT NULL AND c.answer IS NULL AND i.merged_into IS NULL AND i.status='Reported') clarification,
 CASE WHEN $1!='hospital' THEN r.landmark END landmark,r.casualties,a.vehicle,
 CASE WHEN $1!='hospital' THEN ST_X(r.location::geometry) END lng,
 CASE WHEN $1!='hospital' THEN ST_Y(r.location::geometry) END lat,
 i.verified_at,r.citizen IS NULL AS guest,
 CASE WHEN $1!='citizen' THEN f.id END referral,
 CASE WHEN $1!='citizen' THEN f.resource END resource,
 CASE WHEN $1!='citizen' THEN f.status END decision,
 CASE WHEN $1!='citizen' THEN f.expires_at END expires_at,
 CASE WHEN $1!='citizen' THEN h.name END destination,
 CASE WHEN $1 IN ('paramedic','hospital','dispatcher') THEN t.reference END reference,
 (SELECT json_agg(json_build_object('id',e.id,'status',e.status,'time',e.occurred_at,'role',u.role,
 'detail',CASE WHEN $1!='citizen' THEN e.detail END) ORDER BY e.id)
 FROM events e LEFT JOIN users u ON u.id=e.actor WHERE e.incident=i.id) timeline
 FROM incidents i JOIN case_progress cp ON cp.id=i.id JOIN mission_reports r ON r.incident=i.id LEFT JOIN assignments a ON a.incident=i.id AND a.released_by IS NULL LEFT JOIN vehicles v ON v.code=a.vehicle
 LEFT JOIN LATERAL (SELECT * FROM referrals WHERE incident=i.id ORDER BY id DESC LIMIT 1) f ON true
 LEFT JOIN reports original ON original.incident=coalesce(i.parent_id,i.id)
 LEFT JOIN report_reviews c ON c.incident=original.incident
 LEFT JOIN hospitals h ON h.id=f.hospital LEFT JOIN handovers t ON t.referral=f.id
 WHERE ($1='dispatcher' AND i.merged_into IS NULL) OR ($1='citizen' AND i.parent_id IS NULL AND r.citizen=$2) OR ($1='driver' AND v.driver=$2)
 OR ($1='paramedic' AND v.paramedic=$2) OR ($1='hospital' AND h.id=$3 AND f.status NOT IN ('Declined','Expired'))
 ORDER BY i.id DESC`,
    [user.role, user.id, user.hospital],
  );
  await Promise.all(
    rows.map(async (item) => {
      if (user.role === "citizen") return publicEta(item);
      if (
        ["Assigned", "Acknowledged", "En route", "Transporting"].includes(
          item.status,
        )
      ) {
        const trip = await arrival(item.id);
        item.eta = trip?.seconds ?? null;
        if (["driver", "dispatcher"].includes(user.role)) item.route = trip;
      }
    }),
  );
  res.json({
    incidents: rows,
    // Project only events already authorized and redacted for this snapshot.
    ...(since === undefined
      ? {}
      : {
          missedEvents: rows
            .flatMap((item) =>
              (item.timeline || [])
                .filter((e) => e.id > since)
                .map((e) => ({ incident: item.id, id: e.id })),
            )
            .sort((a, b) => a.id - b.id),
        }),
    account: user,
    ...(user.role === "admin" ? await directoryData() : {}),
    ...(await inbox(user, query.after)),
    ...(user.role === "dispatcher"
      ? { reviews: await reviewQueue(), ...(await deskReview()) }
      : {}),
    fleet: await fleet(user),
    ...(await overview(user)),
  });
});
async function change(res, user, fn) {
  const result = await transaction(async (db) => {
    const { id, existing, detail } = await fn(db);
    const {
      rows: [row],
    } = await db.query(
      `SELECT i.id,CASE WHEN i.merged_into IS NULL THEN i.status ELSE cp.public_status END status,r.citizen,v.driver,v.paramedic,(SELECT hospital FROM referrals WHERE incident=i.id ORDER BY id DESC LIMIT 1) facility,cp.root FROM incidents i JOIN case_progress cp ON cp.id=i.id JOIN mission_reports r ON i.id=r.incident LEFT JOIN assignments a ON a.incident=i.id AND a.released_by IS NULL LEFT JOIN vehicles v ON a.vehicle=v.code WHERE i.id=$1`,
      [id],
    );
    if (!existing)
      await db.query(
        "INSERT INTO events(incident,actor,status,detail) VALUES ($1,$2,$3,$4)",
        [id, user.id, row.status, detail],
      );
    if (!existing && row.status === "Reported")
      await notify(db, "New incident", "report:" + id, id);
    if (!existing && row.status === "Assigned") {
      const {
        rows: [active],
      } = await db.query(
        "SELECT id,vehicle FROM assignments WHERE incident=$1 AND released_at IS NULL",
        [id],
      );
      await notify(
        db,
        "New mission",
        "mission:" + active.id,
        id,
        active.vehicle,
        row.driver,
      );
    }
    return row;
  });
  const { id, status, citizen, driver, root } = result;
  const linked = await pool.query(
    "SELECT r.citizen FROM reports r JOIN incidents i ON r.incident=i.id WHERE i.merged_into=$1 AND r.citizen IS NOT NULL",
    [root],
  );
  io.to([
    "dispatch",
    "audit",
    ...(result.paramedic ? ["user:" + result.paramedic] : []),
    ...(result.facility ? ["hospital:" + result.facility] : []),
    ...(status === "Accepted" ? ["inventory"] : []),
    "user:" + citizen,
    ...linked.rows.map((row) => "user:" + row.citizen),
    "user:" + driver,
  ]).emit("refresh");
  res.json({ id, status });
}
app.post("/reports", async ({ user, body }, res) => {
  if (user.role !== "citizen") fail(403, "Citizen access required");
  await submit(body, user, null, res, change, fail);
});
app.post("/incidents/:id/:action", async ({ user, body, params }, res) => {
  const id = z.coerce
    .number()
    .int()
    .positive()
    .max(2147483647)
    .parse(params.id);
  const action = z
    .enum(["verify", "assign", "acknowledge"])
    .parse(params.action);
  if (user.role !== (action === "acknowledge" ? "driver" : "dispatcher"))
    fail(403, "Permission denied");
  await change(res, user, async (db) => {
    const current = (
      await db.query(
        "SELECT i.status,r.category FROM incidents i JOIN mission_reports r ON r.incident=i.id WHERE i.id=$1 AND i.merged_into IS NULL FOR UPDATE OF i",
        [id],
      )
    ).rows[0];
    if (
      !current ||
      current.status !==
        {
          verify: "Reported",
          assign: "Verified",
          acknowledge: "Assigned",
        }[action]
    )
      fail(409, "Case changed. Check the queue.");
    let detail = null;
    if (reviewOnly.includes(current.category))
      fail(409, "Review only. No ambulance dispatch.");
    if (action === "verify") {
      await db.query(
        "UPDATE incidents SET verified_by=$2,verified_at=now(),needs=$3 WHERE id=$1",
        [id, user.id, requirements.parse(body?.needs)],
      );
      detail = await split(db, id, user, body?.casualties, fail);
    } else if (action === "assign") {
      const {
        rows: [last],
      } = await db.query(
        "SELECT max(id) previous FROM assignments WHERE incident=$1 AND released_by IS NOT NULL",
        [id],
      );
      if ((body?.replaces ?? null) !== last.previous)
        fail(409, "Assignment changed");
      detail = await assign(db, id, user, body, fail);
    } else if (action === "acknowledge") {
      const a = await db.query(
        "UPDATE assignments a SET acknowledged_at=now() FROM vehicles v WHERE a.incident=$1 AND a.vehicle=v.code AND v.driver=$2 AND a.released_at IS NULL AND a.issue IS NULL AND a.id=$3",
        [
          id,
          user.id,
          z
            .number()
            .int()
            .positive()
            .nullable()
            .parse(body?.assignment ?? null),
        ],
      );
      if (!a.rowCount) fail(403, "Mission belongs to another driver");
    }
    await db.query("UPDATE incidents SET status=$2 WHERE id=$1", [
      id,
      {
        verify: "Verified",
        assign: "Assigned",
        acknowledge: "Acknowledged",
      }[action],
    ]);
    return { id, detail };
  });
});
app.use((err, req, res, _next) => {
  if (err.code === "23505")
    return res.status(409).json({
      error: "Resource already registered or reserved. Refresh and check.",
    });
  if (err instanceof z.ZodError || err.type === "entity.parse.failed")
    return res.status(400).json({ error: "Invalid fields" });
  log.warn({ code: err.code, status: err.status });
  res.status(err.status || 503).json({
    error:
      err.status && err.status !== 413 ? err.message : "Service unavailable",
  });
});
if (hosted) {
  const shutdown = () => {
    if (draining) return;
    draining = true;
    log.info("Draining API");
    const deadline = setTimeout(() => process.exit(1), 70000);
    deadline.unref();
    io.close(async () => {
      try {
        await pool.end();
        redis.destroy();
        process.exit(0);
      } catch {
        process.exit(1);
      }
    });
  };
  process.once("SIGTERM",shutdown);
  process.once("SIGINT",shutdown);
}
server.listen(port, host, () => {
  log.info("API ready");
  process.send?.(server.address().port);
});
