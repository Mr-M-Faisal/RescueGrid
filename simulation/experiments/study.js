import { performance } from "node:perf_hooks";
import { joint, optimize } from "../algorithms/optimizer.js";
import { compare } from "../algorithms/comparison.js";
import { zones } from "../algorithms/replay.js";

export const policies = ["A", "B", "C", "D"];
export function random(seed) {
  let x = seed;
  return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296;
}
// Future samples are drawn independently of the forecast file.
export function scenario(seed) {
  const rng = random(seed),
    calls = [];
  for (let h = 0; calls.length < 500; h++) {
    const events = [];
    for (let z = 0; z < zones.length; z++) {
      const peak = [8, 13, 18, 21][z % 4];
      const rate =
        0.025 + 0.012 * (z % 5) + (Math.abs((h % 24) - peak) <= 2 ? 0.19 : 0);
      for (let n = 0; n < 16; n++)
        if (rng() < rate)
          events.push({
            minute: h * 60 + Math.floor(rng() * 60),
            z,
            service: 360 + Math.floor(rng() * 841),
            slots: rng() < 0.1 ? 2 : 1,
          });
    }
    calls.push(...events.sort((a, b) => a.minute - b.minute));
  }
  return calls.slice(0, 500);
}
export const percentile = (sorted, p) =>
  sorted.length ? sorted[Math.ceil(p * sorted.length) - 1] : null;
export function trial(
  policy,
  calls,
  { sites, roads, forecast, rules },
  condition = "Baseline",
  observe,
) {
  const blocked = (t) => condition === "Closure" && t < 21600;
  const start = performance.now();
  const fleet = sites
    .slice(0, 4)
    .map((_, site) => ({ site, name: site + 1, free: 0, moves: 0 }));
  const times = [],
    byZone = zones.map(() => ({ total: 0, reached: 0 }));
  let moving = 0,
    empty = 0,
    work = 0,
    shortfalls = 0,
    checks = 0,
    next = 0,
    missing = 0;
  const idle = (t) =>
    fleet
      .filter(
        (u) =>
          u.free <= t &&
          !(blocked(t) && u.site === 1) &&
          !(condition === "Outage" && t < 21600 && u.name === 1),
      )
      .map((ref) => ({
        ref,
        name: ref.name,
        moves: ref.moves,
        times: roads[ref.site].times,
      }));
  const demand = (t) => forecast[Math.floor(t / 3600)];
  const moves = [];
  for (let n = 0; n < calls.length;) {
    const now = calls[n].minute * 60;
    if (policy === "D")
      while (next <= now) {
        const units = idle(next);
        for (const u of units)
          u.options = roads[u.ref.site].options.filter(
            (m) => !blocked(next) || m.site !== 1,
          );
        const plan = optimize(units, demand(next), rules);
        checks++;
        if (!plan.feasible) shortfalls++;
        for (const move of plan.moves) {
          const u = fleet[move.name - 1];
          moves.push({
            minute: next / 60,
            unit: u.name,
            from: u.site,
            to: move.site,
            meters: move.meters,
          });
          u.site = move.site;
          u.free = next + move.seconds;
          u.moves++;
          moving += move.meters;
        }
        next += 1800;
      }
    const batch = [calls[n++]];
    while (n < calls.length && calls[n].minute * 60 === now)
      batch.push(calls[n++]);
    const started = observe ? performance.now() : 0;
    const units = idle(now);
    const jobs = batch.map((c) => ({
      slots: c.slots,
      times: units.map((u) => u.times[c.z]),
    }));
    let pairs = [];
    if (policy === "A" || policy === "B") {
      const available = new Set(units.keys());
      batch.forEach((call, j) => {
        const cost = (i) =>
          policy === "A"
            ? roads[units[i].ref.site].straight[call.z]
            : jobs[j].times[i];
        for (const i of [...available]
          .sort((a, b) => cost(a) - cost(b))
          .slice(0, call.slots)) {
          pairs.push({ i, j, seconds: jobs[j].times[i] });
          available.delete(i);
        }
      });
    } else if (policy === "E") {
      // Replay the dispatcher suggestion one slot at a time, in arrival order.
      const available = new Set(units.keys());
      batch.forEach((call, j) => {
        for (let slot = 0; slot < call.slots && available.size; slot++) {
          const candidates = [...available].sort(
            (a, b) => jobs[j].times[a] - jobs[j].times[b] || a - b,
          );
          const rows = candidates.map((i) => ({
            name: String(units[i].name),
            area: "Citywide",
            blocked: [],
            trip: { seconds: jobs[j].times[i] },
          }));
          const result = compare(
            rows,
            candidates.map((i) => units[i]),
            demand(now),
          );
          const i = candidates.find(
            (k) => String(units[k].name) === result.balanced,
          );
          if (i === undefined) throw Error("Missing exercise recommendation");
          available.delete(i);
          pairs.push({ i, j, seconds: jobs[j].times[i] });
        }
      });
    } else pairs = joint(units, jobs, demand(now), rules).pairs;
    if (observe) observe.batch(performance.now() - started);
    batch.forEach((call, j) => {
      const assigned = pairs.filter((p) => p.j === j);
      if (observe)
        observe.call(
          n - batch.length + j,
          call,
          assigned.map((p) => [units[p.i].name, now + p.seconds]),
          batch.length > 1,
        );
      missing += call.slots - assigned.length;
      byZone[call.z].total++;
      if (!assigned.length) return;
      const first = Math.min(...assigned.map((p) => p.seconds));
      times.push(first);
      if (first <= rules.target) byZone[call.z].reached++;
      for (const { i, seconds } of assigned) {
        const u = units[i].ref,
          road = roads[u.site];
        const duration = seconds + call.service + road.back[call.z];
        u.free = now + duration;
        work += duration;
        empty += road.returnMeters[call.z];
      }
    });
  }
  times.sort((a, b) => a - b);
  return {
    median: percentile(times, 0.5),
    p90: percentile(times, 0.9),
    unserved: (100 * (calls.length - times.length)) / calls.length,
    missing,
    reached: (100 * byZone.reduce((n, z) => n + z.reached, 0)) / calls.length,
    byZone,
    empty: (empty + moving) / 1000,
    relocation: moving / 1000,
    utilization:
      (100 * work) /
      (fleet.length *
        Math.max(...fleet.map((u) => u.free), calls.at(-1).minute * 60, 1)),
    moves,
    checks,
    shortfalls,
    ms: performance.now() - start,
  };
}
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
export function stream(seed, condition) {
  const calls = scenario(seed);
  // Concentrate the first six hours into three without changing call identities.
  if (condition === "Surge")
    for (const call of calls)
      call.minute =
        call.minute < 360 ? Math.floor(call.minute / 2) : call.minute - 180;
  return calls;
}
export function study(inputs, condition = "Baseline") {
  const runs = inputs.seeds.map((seed) => {
    const calls = stream(seed, condition);
    return {
      seed,
      ...Object.fromEntries(
        policies.map((k) => [k, trial(k, calls, inputs, condition)]),
      ),
    };
  });
  const keys = [
    "median",
    "p90",
    "unserved",
    "missing",
    "reached",
    "empty",
    "relocation",
    "utilization",
    "ms",
  ];
  const rng = random(7020);
  const metrics = keys.map((key) => {
    const values = policies.map((k) => mean(runs.map((r) => r[k][key])));
    const pairs = runs.map((r) => r.D[key] - r.C[key]);
    const samples = Array.from({ length: 2000 }, () =>
      mean(pairs.map(() => pairs[Math.floor(rng() * pairs.length)])),
    ).sort((a, b) => a - b);
    return {
      key,
      values,
      difference: mean(pairs),
      low: percentile(samples, 0.025),
      high: percentile(samples, 0.975),
    };
  });
  const byZone = zones.map((name, i) => ({
    name,
    values: policies.map((k) => {
      const rows = runs.map((r) => r[k].byZone[i]);
      const total = rows.reduce((sum, z) => sum + z.total, 0);
      return total
        ? (100 * rows.reduce((sum, z) => sum + z.reached, 0)) / total
        : null;
    }),
  }));
  return { runs, metrics, byZone };
}
