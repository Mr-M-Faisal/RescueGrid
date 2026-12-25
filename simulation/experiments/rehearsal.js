import { trial, random } from "./study.js";
import { zones } from "../algorithms/replay.js";
import fixture from "../fixtures/faisalabad.json" with { type: "json" };

// Approximate constant speed along the local OSRM polyline.
function position(line, percent) {
  const lengths = line
    .slice(1)
    .map(([x, y], i) =>
      Math.hypot(95000 * (x - line[i][0]), 111200 * (y - line[i][1])),
    );
  let left = (lengths.reduce((a, b) => a + b, 0) * percent) / 100;
  for (const [i, length] of lengths.entries()) {
    if (length && left <= length)
      return line[i].map((v, k) => v + ((line[i + 1][k] - v) * left) / length);
    left -= length;
  }
  return line.at(-1);
}

// Hold the joint rule fixed. These two zone calls use the research matrix.
export function standbyExample() {
  const calls = [
    { minute: 15, z: zones.indexOf("Canal Road"), slots: 1, service: 600 },
    { minute: 17, z: zones.indexOf("Clock Tower"), slots: 1, service: 600 },
  ];
  return ["C", "D"].map((policy) => {
    const responses = [];
    const { moves } = trial(policy, calls, fixture, "Baseline", {
      batch() {},
      call(i, c, assigned) {
        const [unit, arrival] = assigned[0] ?? [];
        responses.push({
          zone: zones[c.z],
          unit: unit ?? null,
          wait: unit ? arrival - c.minute * 60 : null,
        });
      },
    });
    return {
      policy,
      responses,
      moves: moves.map((m) => ({
        ...m,
        from: fixture.sites[m.from],
        to: fixture.sites[m.to],
      })),
    };
  });
}

export function rehearsal(seed, roads) {
  const rng = random(seed);
  const secondAt = 110 + Math.floor(rng() * 20);
  const restoreAt = secondAt + 30 + Math.floor(rng() * 30);
  const branches = roads.map((row, i) => {
    const spare = roads[1 - i];
    const first = row.first.seconds,
      second = spare.second.seconds;
    const transportAt = Math.max(first + 60, restoreAt);
    const handoverAt = transportAt + row.transport.seconds;
    const events = [
      [0, "Collision verified"],
      [10, "Duplicate linked"],
      [30, "Signal lost"],
      [60, "Position stale"],
      [90, "Signal restored"],
      [100, "Last bed occupied"],
      [secondAt, "Second call"],
      [restoreAt, "Bed reconfirmed"],
      [first, "First arrival"],
      [secondAt + second, "Second arrival"],
      [transportAt, "Referral accepted"],
      [handoverAt, "Handover recorded"],
    ].sort(([a], [b]) => a - b);
    return {
      start: row.name,
      backup: spare.name,
      first,
      second,
      route: row.first.line,
      transfer: row.transport.line,
      secondRoute: spare.second.line,
      frames: events.map(([time, event]) => {
        const offline = time >= 30 && time < 90;
        const elapsed = offline ? 30 : time;
        const progress = (duration, t) =>
          Math.min(100, Math.max(0, Math.floor((100 * t) / duration)));
        const firstPoint =
          time >= transportAt
            ? position(
                row.transport.line,
                progress(row.transport.seconds, time - transportAt),
              )
            : position(row.first.line, progress(first, elapsed));
        const secondPoint = position(
          spare.second.line,
          progress(second, time - secondAt),
        );
        return {
          time,
          event,
          firstPoint,
          secondPoint,
          online: !offline,
          stale: offline && time >= 60,
          beds: time < 100 || (time >= restoreAt && time < transportAt) ? 1 : 0,
          firstProgress: progress(first, elapsed),
          secondProgress:
            time < secondAt ? null : progress(second, time - secondAt),
          transportProgress:
            time < transportAt
              ? null
              : progress(row.transport.seconds, time - transportAt),
        };
      }),
    };
  });
  return { seed, secondAt, branches, standby: standbyExample() };
}
