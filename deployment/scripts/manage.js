import { migrate } from "./migrations.js";
import fs from "node:fs";
import { spawn, execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
const mode = process.argv[2];
const docker = (...args) =>
  execFileSync("docker", ["compose", "--env-file", ".env", "-f", "deployment/docker/docker-compose.yml", ...args], { stdio: "inherit" });
function initialize() {
  if (!fs.existsSync(".env"))
    fs.writeFileSync(
      ".env",
      fs
        .readFileSync("deployment/docker/development.env.example", "utf8")
        .replace(
          /PASSWORD=$/gm,
          () => "PASSWORD=" + randomBytes(18).toString("hex"),
        ),
      { flag: "wx" },
    );
}
async function database(seed) {
  const { pool, transaction, hash } = await import("../../backend/src/config/db.js");
  const { roles } = await import("../../shared/contracts/index.js");
  try {
    await transaction(async (db) => {
      await migrate(db);
      if (!seed) return;
      const { register, hospitalOrg } =
        await import("../../backend/src/routes/allocation.js");
      if (!process.env.DEMO_PASSWORD) throw Error("Set DEMO_PASSWORD in .env");
      for (const role of Object.keys(roles)) {
        const email = role + "@rescuegrid.test";
        const result = await db.query(
          "INSERT INTO users(email,role,password_hash,organization) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id",
          [
            email,
            role,
            await hash(process.env.DEMO_PASSWORD),
            role === "citizen" ? null : 1,
          ],
        );
        if (role === "driver" && result.rowCount)
          await db.query(
            "INSERT INTO vehicles VALUES ('RG-01',$1,false) ON CONFLICT DO NOTHING",
            [result.rows[0].id],
          );
      }
      await db.query(
        "UPDATE vehicles SET paramedic=(SELECT id FROM users WHERE email='paramedic@rescuegrid.test' AND role='paramedic') WHERE code='RG-01' AND paramedic IS NULL",
      );
      await db.query(
        "INSERT INTO hospitals(name,manager) SELECT 'Canal Simulation Hospital',id FROM users WHERE email='hospital@rescuegrid.test' AND role='hospital' ON CONFLICT DO NOTHING",
      );
      const {
        rows: [primary],
      } = await db.query(
        "SELECT h.id,h.manager FROM hospitals h JOIN users u ON u.id=h.manager WHERE u.email='hospital@rescuegrid.test'",
      );
      if (primary)
        await db.query(
          "UPDATE users SET organization=$1 WHERE id=$2 AND organization IS DISTINCT FROM $1",
          [await hospitalOrg(db, primary.id), primary.manager],
        );
      if (!(await db.query("SELECT FROM vehicles WHERE code='RG-20'")).rowCount)
        await register(db, {
          kind: "unit",
          code: "RG-20",
          equipment: ["oxygen", "extrication"],
          skills: ["basic", "rescue"],
        });
      if (
        !(
          await db.query(
            "SELECT FROM hospitals WHERE name='University Simulation Hospital'",
          )
        ).rowCount
      )
        await register(db, {
          kind: "hospital",
          name: "University Simulation Hospital",
          base: "University Road",
        });
    });
  } finally {
    await pool.end();
  }
}
if (mode === "stop" || mode === "dev") {
  const net = await import("node:net");
  if (mode === "stop") {
    const socket = net.connect(4301, "127.0.0.1", () => socket.end("stop"));
    socket.on("error", () => console.log("No running RescueGrid supervisor"));
  } else {
    initialize();
    docker(
      ...(fs.existsSync(".local/routing/ready") ? ["--profile", "roads"] : []),
      "up",
      "-d",
      "--wait",
    );
    await database(true);
    const children = [];
    const control = net.createServer((socket) =>
      socket.once("data", (d) => {
        if (String(d) === "stop") shutdown();
      }),
    );
    let stopping = false;
    function shutdown() {
      if (stopping) return;
      stopping = true;
      for (const p of children)
        if (p.exitCode === null) {
          if (process.platform === "win32") {
            try {
              execFileSync("taskkill", ["/PID", String(p.pid), "/T", "/F"]);
            } catch {}
          } else p.kill();
        }
      control.close();
    }
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
    control.listen(4301, "127.0.0.1", () => {
      for (const args of [
        ["backend/src/server.js"],
        [
          "node_modules/next/dist/bin/next",
          "dev",
          "frontend",
          "--webpack",
          "-H",
          "127.0.0.1",
        ],
      ]) {
        const child = spawn(process.execPath, args, {
          stdio: "inherit",
          env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
        });
        children.push(child);
        child.once("exit", shutdown);
      }
    });
  }
} else {
  initialize();
  if (mode === "setup")
    execFileSync(process.execPath, [process.env.npm_execpath, "install"], {
      stdio: "inherit",
    });
  if (["setup", "up"].includes(mode))
    docker(
      ...(fs.existsSync(".local/routing/ready") ? ["--profile", "roads"] : []),
      "up",
      "-d",
      "--wait",
    );
  if (mode !== "up") await database(mode !== "migrate");
}
