import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { z } from "zod";
import { pool, transaction } from "../config/db.js";
import { network, replay } from "../../../simulation/algorithms/replay.js";
import { audit } from "./coordination.js";
import { areas } from "../../../shared/contracts/index.js";
import { route } from "../services/routing.js";
import { rehearsal } from "../../../simulation/experiments/rehearsal.js";
const run = promisify(execFile);
const input = z
  .object({
    seed: z.number().int().min(0).max(2147483647),
    count: z.number().int().min(2).max(500),
    fleet: z.number().int().min(2).max(4),
    disruption: z.enum(["none", "delay", "outage", "closure"]),
    start: z.number().int().min(0).max(499),
    length: z.number().int().min(1).max(500),
  })
  .refine((c) => c.disruption === "none" || c.start < c.count);
export function exercises(app, { io, fail }) {
  app.use("/exercises", (req, res, next) => {
    if (!["dispatcher", "admin"].includes(req.user.role))
      fail(403, "Exercise access required");
    next();
  });
  app.get("/exercises", async (req, res) => {
    res.json(
      (
        await pool.query(
          "SELECT id,created_at,config FROM exercises ORDER BY id DESC LIMIT 50",
        )
      ).rows,
    );
  });
  app.get("/exercises/rehearsal", async ({ query }, res) => {
    const seed = z.coerce
      .number()
      .int()
      .min(0)
      .max(2147483647)
      .parse(query.seed);
    const scene = areas["Canal Road"];
    const [transfer, ...trips] = await Promise.all([
      route(scene, areas["University Road"]),
      ...["D Ground", "Clock Tower"].flatMap((name) => [
        route(areas[name], scene),
        route(areas[name], [73.111, 31.408]),
      ]),
    ]);
    if (!transfer || trips.some((t) => !t))
      fail(503, "Road matrix unavailable. Start local OSRM.");
    res.json(
      rehearsal(
        seed,
        ["D Ground", "Clock Tower"].map((name, i) => ({
          name,
          first: trips[2 * i],
          second: trips[2 * i + 1],
          transport: transfer,
        })),
      ),
    );
  });
  app.get("/exercises/:id", async ({ params }, res) => {
    const id = z.coerce.number().int().positive().parse(params.id);
    const {
      rows: [row],
    } = await pool.query(
      "SELECT id,created_at,config,replay FROM exercises WHERE id=$1",
      [id],
    );
    if (!row) fail(404, "Exercise not found");
    res.json(row);
  });
  // One API process owns the research slot. Release only after the job
  // settles, even if the browser aborts the request.
  let busy = false;
  app.post("/exercises", async (req, res) => {
    if (busy) fail(429, "Exercise in progress. Retry shortly.");
    busy = true;
    try {
      await generate(req, res);
    } finally {
      busy = false;
    }
  });
  async function generate({ user, body }, res) {
    const config = input.parse(body);
    let calls, roads;
    if (body.source !== undefined) {
      const source = z.number().int().positive().parse(body.source);
      const {
        rows: [original],
      } = await pool.query("SELECT config,replay FROM exercises WHERE id=$1", [
        source,
      ]);
      if (
        !original ||
        original.config.seed !== config.seed ||
        original.config.count !== config.count ||
        original.config.fleet !== config.fleet
      )
        fail(409, "Choose a matching exercise");
      roads = original.replay.roads;
      calls = original.replay.calls;
      config.source = source;
    } else {
      try {
        roads = await network();
      } catch {
        fail(503, "Road matrix unavailable. Start local OSRM.");
      }
      const { stdout } = await run(
        "python",
        [
          "-B",
          "simulation/scenarios/scenario.py",
          String(config.seed),
          String(config.count),
        ],
        { timeout: 5000 },
      );
      calls = JSON.parse(stdout);
    }
    const data = { roads, calls, frames: replay(calls, roads, config) };
    const result = await transaction(async (db) => {
      const {
        rows: [row],
      } = await db.query(
        "INSERT INTO exercises(owner_id,config,replay) VALUES($1,$2,$3) RETURNING id,config,created_at",
        [user.id, config, data],
      );
      await audit(db, user, "Generated simulation", {
        exercise: row.id,
        seed: config.seed,
        calls: config.count,
      });
      return row;
    });
    io.to("audit").emit("refresh");
    res.json({ ...result, replay: data });
  }
}
