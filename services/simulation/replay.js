import { areas } from "../../packages/contracts/index.js";

export const router =
  process.env.RG_DEPLOYMENT === "production"
    ? "http://routing:5000"
    : "http://127.0.0.1:5050";
export const bases = [
  [73.073, 31.425],
  [73.108, 31.422],
  [73.09, 31.41],
  [73.12, 31.433],
];
export const locations = {
  ...areas,
  "Sector 1": [73.083, 31.434],
  "Sector 2": [73.098, 31.425],
  "Sector 3": [73.089, 31.418],
  "Sector 4": [73.118, 31.418],
  "Sector 5": [73.099, 31.414],
  "Sector 6": [73.107, 31.437],
};
export const zones = Object.keys(locations);
export async function network() {
  const points = [...bases, ...Object.values(locations)];
  const coords = points.map((p) => p.join(",")).join(";");
  const response = await fetch(
    router +
      "/table/v1/driving/" +
      coords +
      "?annotations=duration,distance&radiuses=" +
      points.map(() => 500).join(";"),
    { signal: AbortSignal.timeout(3000) },
  );
  if (!response.ok) throw Error("Routing unavailable");
  const { durations, distances } = await response.json();
  return bases.map(([x, y], index) =>
    zones.map((name, j) => {
      const [lng, lat] = locations[name];
      const straight = Math.hypot((lng - x) * 95000, (lat - y) * 111200);
      const seconds = durations[index][j + 4],
        meters = distances[index][j + 4],
        back = durations[j + 4][index];
      if (
        ![seconds, meters, back].every(
          (value) => Number.isFinite(value) && value > 0,
        )
      )
        throw Error("Missing route");
      return {
        straight: Math.round(straight),
        seconds: Math.ceil(seconds),
        meters: Math.ceil(meters),
        back: Math.ceil(back),
      };
    }),
  );
}

// Independent fixed-base fleets receive the same arrivals and service durations.
export function simulate(calls, roads, config, policy) {
  const available = Array(config.fleet).fill(0);
  return calls.map((call, index) => {
    const now = call.minute * 60;
    const disrupted =
      index >= config.start && index < config.start + config.length;
    const choices = [];
    for (let k = 0; k < available.length; k++) {
      if (
        available[k] > now ||
        (disrupted && config.disruption === "outage" && k === 0)
      )
        continue;
      const path = roads[k][zones.indexOf(call.landmark)];
      if (disrupted && config.disruption === "closure" && k === 1) continue;
      const travel =
        path.seconds +
        (disrupted && config.disruption === "delay" && k === 0 ? 600 : 0);
      choices.push({
        unit: k + 1,
        travel,
        meters: path.meters,
        score: policy === "A" ? path.straight : travel,
        back: path.back,
      });
    }
    choices.sort((a, b) => a.score - b.score || a.unit - b.unit);
    const assigned = choices.slice(0, call.casualties);
    for (const choice of assigned)
      available[choice.unit - 1] =
        now + choice.travel + call.service * 60 + choice.back;
    return {
      units: assigned.map((c) => c.unit),
      response: assigned.length
        ? Math.min(...assigned.map((c) => c.travel))
        : null,
      missing: call.casualties - assigned.length,
      meters: assigned.reduce((sum, c) => sum + c.meters, 0),
      disrupted: disrupted && config.disruption !== "none",
    };
  });
}
export function replay(calls, roads, config) {
  const a = simulate(calls, roads, config, "A"),
    b = simulate(calls, roads, config, "B");
  return calls.map((call, index) => ({ ...call, A: a[index], B: b[index] }));
}
