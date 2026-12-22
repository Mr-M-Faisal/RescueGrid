import express from "express";
import { createServer } from "node:http";
import { timingSafeEqual } from "node:crypto";
import { Server } from "socket.io";
import { createClient } from "redis";
import { z } from "zod";
import pino from "pino";
import { pool, transaction, hash, random, sessionKey } from "./db.js";
import { areas, categories } from "../../packages/contracts/index.js";
const log = pino(),
  app = express(),
  server = createServer(app);
const origin = "http://127.0.0.1:3000";
const io = new Server(server, {
  cors: { origin },
  allowRequest: (req, done) =>
    done(null, !req.headers.origin || req.headers.origin === origin),
});
const redis = createClient({
  socket: { host: "127.0.0.1" },
  password: process.env.REDIS_PASSWORD,
  disableOfflineQueue: true,
});
redis.on("error", (e) => log.error(e.code));
pool.on("error", (e) => log.error(e.code));
await redis.connect();
const fail = (status, message) => {
  throw Object.assign(Error(message), { status });
};
app.use(
  (req, res, next) => {
    res.set({
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    });
    res.on("finish", () =>
      log.info({
        method: req.method,
        status: res.statusCode,
        route: req.route?.path,
        user: req.user?.id,
      }),
    );
    if (req.method === "OPTIONS") return res.sendStatus(204);
    next();
  },
  express.json({ limit: "8kb" }),
);
app.get("/health", (_, res) =>
  res.json({ service: "RescueGrid", simulation: true }),
);
app.get("/health/ready", async (_, res) => {
  const { rows } = await pool.query(
    "SELECT postgis_version() AS postgis, current_database() AS database",
  );
  res.json({ ...rows[0], redis: await redis.ping() });
});
app.post("/login", async (req, res) => {
  const { email, password } = z
    .object({ email: z.email(), password: z.string().min(1).max(200) })
    .parse(req.body);
  const key = "attempt:" + process.env.POSTGRES_DB + ":" + req.ip;
  const n = await redis.incr(key);
  if (n === 1) await redis.expire(key, 60);
  if (n > 60) fail(429, "Try again in one minute");
  const u = (await pool.query("SELECT * FROM users WHERE email=$1", [email]))
    .rows[0];
  if (
    !u ||
    !timingSafeEqual(
      Buffer.from(u.password_hash),
      Buffer.from(await hash(password, u.password_hash.split(":")[0])),
    )
  )
    fail(401, "Check your demo password");
  const token = random(),
    user = { id: u.id, role: u.role };
  await redis.set(sessionKey(token), JSON.stringify(user), { EX: 28800 });
  res.json({ token, ...user });
});
async function authenticate(token) {
  if (typeof token !== "string" || token.length !== 48)
    fail(401, "Sign in again");
  const user = JSON.parse(await redis.get(sessionKey(token)));
  if (!user) fail(401, "Sign in again");
  return user;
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
  const timer = setInterval(async () => {
    try {
      await authenticate(socket.handshake.auth.token);
    } catch {
      socket.disconnect();
    }
  }, 30000);
  socket.on("disconnect", () => clearInterval(timer));
});
app.use(async (req, res, next) => {
  req.token = req.headers.authorization?.replace(/^Bearer /, "");
  req.user = await authenticate(req.token);
  next();
});
app.post("/logout", async (req, res) => {
  const key = sessionKey(req.token);
  await redis.del(key);
  io.in(key).disconnectSockets(true);
  res.sendStatus(204);
});
app.get("/dashboard/:role", async ({ params, user }, res) => {
  if (user.role !== params.role)
    fail(403, "This dashboard belongs to another role");
  const { rows } = await pool.query(
    `SELECT i.id,i.status,i.created_at,r.category,r.landmark,r.casualties,a.vehicle
 FROM incidents i JOIN reports r ON r.incident=i.id LEFT JOIN assignments a ON a.incident=i.id LEFT JOIN vehicles v ON v.code=a.vehicle
 WHERE $1='dispatcher' OR ($1='citizen' AND r.citizen=$2) OR ($1='driver' AND v.driver=$2)
 ORDER BY i.id DESC`,
    [user.role, user.id],
  );
  const fleet =
    user.role === "dispatcher"
      ? (
          await pool.query(
            "SELECT code FROM vehicles WHERE on_duty AND NOT EXISTS (SELECT FROM assignments WHERE vehicle=code AND released_at IS NULL)",
          )
        ).rows
      : [];
  res.json({ incidents: rows, fleet });
});
async function change(res, user, fn) {
  const result = await transaction(async (db) => {
    const { id, existing } = await fn(db);
    const {
      rows: [row],
    } = await db.query(
      `SELECT i.id,i.status,r.citizen,v.driver FROM incidents i JOIN reports r ON i.id=r.incident LEFT JOIN assignments a ON a.incident=i.id LEFT JOIN vehicles v ON a.vehicle=v.code WHERE i.id=$1`,
      [id],
    );
    if (!existing)
      await db.query(
        "INSERT INTO events(incident,actor,status) VALUES ($1,$2,$3)",
        [id, user.id, row.status],
      );
    return row;
  });
  const { id, status, citizen, driver } = result;
  io.to(["dispatch", "user:" + citizen, "user:" + driver]).emit("refresh");
  res.json({ id, status });
}
app.post("/reports", async ({ user, body }, res) => {
  if (user.role !== "citizen") fail(403, "Citizen access required");
  const { requestId, category, landmark, casualties } = z
    .object({
      requestId: z.uuid(),
      category: z.enum(categories),
      landmark: z.enum(Object.keys(areas)),
      casualties: z.number().int().min(1).max(99),
    })
    .parse(body);
  await change(res, user, async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", [requestId]);
    const prev = (
      await db.query(
        "SELECT incident FROM reports WHERE id=$1 AND citizen=$2",
        [requestId, user.id],
      )
    ).rows[0];
    if (prev) return { id: prev.incident, existing: true };
    const { id } = (
      await db.query("INSERT INTO incidents DEFAULT VALUES RETURNING id")
    ).rows[0];
    await db.query(
      "INSERT INTO reports VALUES($1,$2,$3,$4,$5,ST_SetSRID(ST_MakePoint($6,$7),4326),$8)",
      [
        requestId,
        user.id,
        id,
        category,
        landmark,
        ...areas[landmark],
        casualties,
      ],
    );
    return { id };
  });
});
app.post("/incidents/:id/:action", async ({ user, body, params }, res) => {
  const id = z.coerce
    .number()
    .int()
    .positive()
    .max(2147483647)
    .parse(params.id);
  const action = z
    .enum(["assign", "acknowledge", "close"])
    .parse(params.action);
  if (user.role !== (action === "acknowledge" ? "driver" : "dispatcher"))
    fail(403, "Permission denied");
  await change(res, user, async (db) => {
    const current = (
      await db.query("SELECT status FROM incidents WHERE id=$1 FOR UPDATE", [
        id,
      ])
    ).rows[0];
    if (
      !current ||
      current.status !==
        { assign: "Reported", acknowledge: "Assigned", close: "Acknowledged" }[
          action
        ]
    )
      fail(409, "Case changed. Check the queue.");
    if (action === "assign") {
      const { vehicle } = z.object({ vehicle: z.string().max(32) }).parse(body);
      const a = await db.query(
        "INSERT INTO assignments(incident,vehicle,dispatcher) SELECT $1,code,$2 FROM vehicles WHERE code=$3 AND on_duty FOR UPDATE",
        [id, user.id, vehicle],
      );
      if (!a.rowCount) fail(409, "Unit unavailable");
    } else if (action === "acknowledge") {
      const a = await db.query(
        "UPDATE assignments a SET acknowledged_at=now() FROM vehicles v WHERE a.incident=$1 AND a.vehicle=v.code AND v.driver=$2 AND a.released_at IS NULL",
        [id, user.id],
      );
      if (!a.rowCount) fail(403, "Mission belongs to another driver");
    } else
      await db.query(
        "UPDATE assignments SET released_at=now() WHERE incident=$1",
        [id],
      );
    await db.query("UPDATE incidents SET status=$2 WHERE id=$1", [
      id,
      { assign: "Assigned", acknowledge: "Acknowledged", close: "Closed" }[
        action
      ],
    ]);
    return { id };
  });
});
app.use((err, req, res, _next) => {
  if (err.code === "23505")
    return res
      .status(409)
      .json({ error: "Already reserved. Refresh the queue." });
  if (err instanceof z.ZodError || err.type === "entity.parse.failed")
    return res.status(400).json({ error: "Invalid fields" });
  log.warn({ code: err.code, status: err.status });
  res
    .status(err.status || 503)
    .json({
      error:
        err.status && err.status !== 413 ? err.message : "Service unavailable",
    });
});
server.listen(Number(process.env.API_PORT || 4000), "127.0.0.1", () => {
  log.info("API ready");
  process.send?.(server.address().port);
});
