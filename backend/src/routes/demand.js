import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { z } from "zod";
import { hosted, pool, transaction } from "../config/db.js";
import { audit } from "./coordination.js";
import { locations } from "../../../simulation/algorithms/replay.js";

import { demandWindow } from "../../../shared/contracts/index.js";
const { trainHours, validationHours, testHours } = demandWindow;
const run = promisify(execFile);
const places = Object.entries(locations);
const metric = z.number().nonnegative();
const scores = z.object({ average: metric, boost: metric });
const series = metric.array().length(testHours + 1);
const snapshot = z.object({
  simulated: z.literal(true),
  sklearn: z.string(),
  periods: z.array(z.iso.datetime({ offset: true })).length(4),
  zones: z
    .array(
      z.object({
        counts: z
          .array(z.number().int().nonnegative())
          .length(trainHours + validationHours + testHours),
        validation: scores,
        test: scores,
        winner: z.enum(["average", "boost"]),
        estimates: z.object({ average: series, boost: series }),
      }),
    )
    .length(places.length),
});
const fields = "id,seed,created_at,snapshot";
async function train(seed, fail) {
  const python =
    process.platform === "win32"
      ? ".local/venv/Scripts/python.exe"
      : hosted ? ".venv/bin/python" : ".local/venv/bin/python";
  try {
    const { stdout } = await run(
      python,
      [
        "-I",
        "-B",
        "ai-engine/demand.py",
        String(seed),
        String(places.length),
      ],
      {
        timeout: 60000,
        windowsHide: true,
        env: Object.fromEntries(
          Object.entries(process.env).filter(([k]) =>
            /^(systemroot|windir|path|temp|tmp|userprofile|localappdata|home)$/i.test(
              k,
            ),
          ),
        ),
      },
    );
    const data = snapshot.parse(JSON.parse(stdout));
    data.zones.forEach((row, i) => {
      [row.name, row.point] = places[i];
    });
    return data;
  } catch {
    fail(
      503,
      "Forecast unavailable. Check the local Python environment with npm run forecast:setup.",
    );
  }
}
export function demand(app, { io, fail }) {
  let running = null;
  app.use("/demand", (req, res, next) => {
    if (!["admin", "dispatcher"].includes(req.user.role))
      fail(403, "Forecast access required");
    next();
  });
  app.get("/demand", async (req, res) =>
    res.json(
      (
        await pool.query(
          "SELECT id,seed,created_at FROM demand_runs ORDER BY id DESC LIMIT 50",
        )
      ).rows,
    ),
  );
  app.get("/demand/:id", async ({ params }, res) => {
    const id = z.coerce
      .number()
      .int()
      .positive()
      .max(2147483647)
      .parse(params.id);
    const {
      rows: [row],
    } = await pool.query("SELECT " + fields + " FROM demand_runs WHERE id=$1", [
      id,
    ]);
    if (!row) fail(404, "Forecast not found");
    res.json(row);
  });
  app.post("/demand", async ({ user, body }, res) => {
    if (user.role !== "admin") fail(403, "Admin training required");
    const { seed, requestId } = z
      .strictObject({
        seed: z.number().int().min(0).max(2147483647),
        requestId: z.uuid(),
      })
      .parse(body);
    const key = [user.id, requestId];
    const {
      rows: [saved],
    } = await pool.query(
      "SELECT " +
        fields +
        " FROM demand_runs WHERE owner_id=$1 AND request_id=$2",
      key,
    );
    if (saved) {
      if (saved.seed !== seed) fail(409, "Retry seed changed");
      return res.json(saved);
    }
    if (running) {
      if (
        running.id !== requestId ||
        running.user !== user.id ||
        running.seed !== seed
      )
        fail(409, "Training in progress. Retry shortly.");
      return res.json(await running.job);
    }
    const job = (async () => {
      const data = await train(seed, fail);
      const result = await transaction(async (db) => {
        const {
          rows: [row],
        } = await db.query(
          "INSERT INTO demand_runs(owner_id,request_id,seed,snapshot) VALUES($1,$2,$3,$4) RETURNING " +
            fields,
          [...key, seed, data],
        );
        await audit(db, user, "Trained demand models", { run: row.id, seed });
        return row;
      });
      io.to(["audit", "dispatch"]).emit("forecast", result.id);
      io.to("audit").emit("refresh");
      return result;
    })();
    running = { id: requestId, user: user.id, seed, job };
    try {
      res.json(await job);
    } finally {
      running = null;
    }
  });
}
