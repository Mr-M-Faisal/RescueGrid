import { covers, dispatchPolicy } from "../../packages/contracts/index.js";
import { locations, zones } from "./replay.js";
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
