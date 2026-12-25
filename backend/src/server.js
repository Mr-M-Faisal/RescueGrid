import { configureApp } from "./app.js";
import { setTimeout } from "node:timers";
import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { createClient } from "redis";
import pino from "pino";
import { hosted, secret, pool } from "./config/db.js";
const log = pino(),
  app = express();
const { server, origin, host, port } = process.argv.includes("--secure")
  ? await (await import("./config/secure.js")).secureServer(app)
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
let draining = false;
configureApp(app, { origin, log, io, redis, isDraining: () => draining });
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
  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
}
server.listen(port, host, () => {
  log.info("API ready");
  process.send?.(server.address().port);
});
