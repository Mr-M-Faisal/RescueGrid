import { createHash } from "node:crypto";
import { random, stream, trial, percentile, policies } from "./study.js";
import { zones } from "../algorithms/replay.js";
import { reportConditions } from "../../shared/contracts/index.js";
export const digest = (value) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
export const conditions = [...reportConditions, "Shift"];
export const methods = [...policies, "E"];
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
export function paired(values, rng = random(7020)) {
  const samples = Array.from({ length: 2000 }, () =>
    mean(values.map(() => values[Math.floor(rng() * values.length)])),
  ).sort((a, b) => a - b);
  return {
    estimate: mean(values),
    low: percentile(samples, 0.025),
    high: percentile(samples, 0.975),
  };
}

export function shifted(calls, forecast) {
  let seen = 0;
  return calls.map((call) => {
    const weights = forecast[Math.floor(call.minute / 60)];
    const order = zones
      .map((_, i) => i)
      .sort((a, b) => weights[b] - weights[a] || a - b);
    const rank = order.indexOf(call.z);
    if (rank >= 3 || ++seen % 2) return call;
    const z = order.at(-1 - rank);
    return weights[z] < weights[call.z] ? { ...call, z } : call;
  });
}

// Labels come from incident identity, independently of the detector's thresholds.
export function pairsFor(seed) {
  const rng = random(seed);
  return Array.from({ length: 50 }, (_, i) => {
    const same = i % 2 === 0;
    const lookalike = !same && i % 4 === 1;
    const original = seed + "-" + i;
    return {
      original,
      witness: same ? original : original + "b",
      kind: same ? "witness" : lookalike ? "same road" : "other incident",
      meters: 0.5 + Math.floor(rng() * (same ? 190 : lookalike ? 115 : 450)),
      delay: 1 + Math.floor(rng() * (same ? 690 : lookalike ? 840 : 1200)),
      category: rng() < (same ? 0.94 : lookalike ? 0.85 : 0.4),
    };
  });
}
export function confusion(pairs) {
  const counts = { tp: 0, fp: 0, tn: 0, fn: 0, lookalikes: 0, falseLinks: 0 };
  for (const p of pairs) {
    const hit = p.meters <= 150 && p.delay <= 600 && p.category;
    const same = p.original === p.witness;
    counts[same ? (hit ? "tp" : "fn") : hit ? "fp" : "tn"]++;
    if (p.kind === "same road") {
      counts.lookalikes++;
      if (hit) counts.falseLinks++;
    }
  }
  const { tp, fp, fn } = counts;
  return {
    ...counts,
    precision: tp / (tp + fp),
    recall: tp / (tp + fn),
    f1: (2 * tp) / (2 * tp + fp + fn),
  };
}

export function experiment(inputs) {
  const results = [],
    runs = [],
    timings = [],
    traces = [];
  for (const condition of conditions) {
    const runtime = Object.fromEntries(methods.map((k) => [k, []]));
    let changed = 0;
    const groups = inputs.seeds.map((seed) => {
      const original = stream(seed, condition);
      const calls =
        condition === "Shift" ? shifted(original, inputs.forecast) : original;
      changed += calls.filter((c, i) => c.z !== original[i].z).length;
      return Object.fromEntries(
        methods.map((policy) => {
          const ordered = [],
            over = [];
          const out = trial(policy, calls, inputs, condition, {
            batch(ms) {
              runtime[policy].push(ms);
            },
            call(i, c, assigned, overlap) {
              ordered.push([i, c.minute, c.z, c.slots, assigned]);
              if (overlap)
                over.push(
                  assigned.length
                    ? Math.min(
                        ...assigned.map(
                          ([, arrival]) => arrival - c.minute * 60,
                        ),
                      )
                    : null,
                );
            },
          });
          const served = over.filter((t) => t != null).sort((a, b) => a - b);
          if (!served.length) throw Error("No served overlapping calls");
          const metrics = {
            median: out.median,
            p90: out.p90,
            unserved: out.unserved,
            missing: out.missing,
            reached: out.reached,
            empty: out.empty,
            relocation: out.relocation,
            utilization: out.utilization,
            overlapTimely:
              (100 * served.filter((t) => t <= inputs.rules.target).length) /
              over.length,
            overlapUnserved:
              (100 * (over.length - served.length)) / over.length,
            overlapP90: percentile(served, 0.9),
          };
          runs.push({
            condition,
            seed,
            policy,
            ...metrics,
            overlap: over.length,
          });
          traces.push({
            condition,
            seed,
            policy,
            digest: digest([ordered, out.moves]),
          });
          return [
            policy,
            { metrics, byZone: out.byZone, overlap: over.length },
          ];
        }),
      );
    });
    const values = {};
    for (const k of methods) {
      values[k] = Object.fromEntries(
        Object.keys(groups[0][k].metrics).map((key) => [
          key,
          mean(groups.map((g) => g[k].metrics[key])),
        ]),
      );
      const times = runtime[k].sort((a, b) => a - b);
      timings.push({
        condition,
        policy: k,
        batches: times.length,
        p50_ms: percentile(times, 0.5),
        p95_ms: percentile(times, 0.95),
        p99_ms: percentile(times, 0.99),
      });
    }
    const effects = {};
    for (const [a, b] of [
      ["B", "A"],
      ["D", "C"],
      ["E", "B"],
    ]) {
      // Keep the bootstrap stream in the original study's metric order.
      const rng = random(7020);
      effects[a + b] = Object.fromEntries(
        Object.keys(values[a]).map((key) => [
          key,
          paired(
            groups.map((g) => g[a].metrics[key] - g[b].metrics[key]),
            rng,
          ),
        ]),
      );
    }
    const geography = zones.map((name, i) => {
      const total = groups.reduce((n, g) => n + g.A.byZone[i].total, 0);
      const rates = Object.fromEntries(
        methods.map((k) => [
          k,
          (100 * groups.reduce((n, g) => n + g[k].byZone[i].reached, 0)) /
            total,
        ]),
      );
      return { name, total, ...rates, delta: rates.D - rates.C };
    });
    results.push({
      condition,
      changed,
      overlap: groups.reduce((n, g) => n + g.A.overlap, 0),
      values,
      effects,
      geography,
    });
  }
  const pairs = inputs.seeds.flatMap(pairsFor);
  const evidence = {
    input: digest(inputs),
    forecast: digest(inputs.forecast),
    trace: digest(traces),
    labels: digest(pairs),
    duplicates: confusion(pairs),
    results,
  };
  return { evidence, runs, traces, timings };
}
