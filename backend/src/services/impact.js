import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";
import { dispatchPolicy } from "../../../shared/contracts/index.js";
import { compare, nextDemand } from "../../../simulation/algorithms/comparison.js";
export {
  compare,
  nextDemand,
  scopedTimes,
} from "../../../simulation/algorithms/comparison.js";
import { matrix } from "./coverage-roads.js";

export async function assess(db, id, rows, start = performance.now()) {
  const available = rows.filter(
    (v) => v.on_duty && v.fresh && !v.busy && v.paramedic,
  );
  const eligible = available.filter((v) => !v.blocked.length);
  let impact = null,
    forecast = null;
  let unavailable = eligible.length
    ? "Road coverage unavailable"
    : "No eligible unit";
  if (eligible.length && available.length <= dispatchPolicy.matrixLimit) {
    const [roads, run] = await Promise.all([
      matrix([], available, [], () => null),
      db.query("SELECT id,snapshot FROM demand_runs ORDER BY id DESC LIMIT 1"),
    ]);
    if (roads) {
      const latest = run.rows[0];
      const weights = nextDemand(latest?.snapshot);
      forecast = weights ? latest.id : null;
      impact = compare(available, roads, weights);
      unavailable = null;
    }
  } else if (eligible.length) unavailable = "Coverage fleet limit exceeded";
  const best = rows[0]?.trip ? rows[0].name : null;
  const times = available.map((v) => new Date(v.located_at).getTime() + 30000);
  const expires = times.length ? Math.min(...times) : null;
  const token = createHash("sha256")
    .update(
      JSON.stringify([
        id,
        forecast,
        rows.map((v) =>
          v.busy || !v.on_duty || !v.fresh ? [v.name, v.blocked] : v,
        ),
        impact,
      ]),
    )
    .digest("hex");
  return {
    rows,
    forecast,
    best,
    impact,
    unavailable,
    expires,
    token,
    elapsed: Math.ceil(performance.now() - start),
  };
}
