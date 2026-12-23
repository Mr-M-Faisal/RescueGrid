import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";
import { covers, dispatchPolicy } from "../../packages/contracts/index.js";
import { locations, zones } from "../../services/simulation/replay.js";
import { matrix } from "./coverage-roads.js";

const points = Object.values(locations);
const { target, minimum, maxExtra, penalty } = dispatchPolicy;
export function scopedTimes(times, area) {
  return times.map((value, z) => (covers(area, points[z][0]) ? value : null));
}
export function nextDemand(snapshot) {
  const weights = zones.map((name) => {
    const row = snapshot?.zones?.find((z) => z.name === name);
    return row?.estimates?.[row.winner]?.[168];
  });
  return weights.every((n) => Number.isFinite(n) && n >= 0) ? weights : null;
}

// Only the two quickest responders per zone can change the next-call time
// when one unit leaves. Use stable vehicle codes to break ties.
export function compare(rows, roadRows, weights) {
  const fleet = rows.map((v, i) => ({
    name: v.name,
    times: scopedTimes(roadRows[i].times, v.area),
  }));
  const pairs = zones.map((_, z) =>
    fleet
      .flatMap((u) =>
        u.times[z] == null ? [] : [{ unit: u.name, seconds: u.times[z] }],
      )
      .sort((a, b) => a.seconds - b.seconds || a.unit.localeCompare(b.unit))
      .slice(0, 2),
  );
  const baseline = pairs.map(([first], i) => ({
    name: zones[i],
    point: points[i],
    demand: weights?.[i] ?? null,
    before: first ?? null,
  }));
  const fastest = rows.find((v) => !v.blocked.length && v.trip)?.trip.seconds;
  let balanced = null;
  const choices = {};
  for (const row of rows) {
    if (row.blocked.length) continue;
    const lost = [],
      gaps = [];
    let risk = 0;
    const after = pairs.map(([first, backup], i) => {
      const next = first?.unit === row.name ? backup : first;
      if (first?.seconds <= target && (!next || next.seconds > target)) {
        lost.push(zones[i]);
        risk += weights?.[i] ?? 0;
      }
      if (first?.seconds <= minimum && (!next || next.seconds > minimum))
        gaps.push(zones[i]);
      return next ?? null;
    });
    const extra = row.trip ? row.trip.seconds - fastest : null;
    const score =
      weights && extra !== null && extra <= maxExtra
        ? row.trip.seconds + penalty * risk
        : null;
    choices[row.name] = {
      after,
      lost,
      gaps,
      risk: weights ? risk : null,
      extra,
      score,
    };
    if (score !== null && (!balanced || score < choices[balanced].score))
      balanced = row.name;
  }
  return { baseline, choices, balanced };
}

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
