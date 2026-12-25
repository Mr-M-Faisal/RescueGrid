import { router, locations } from "../../../simulation/algorithms/replay.js";
export async function matrix(sites, units, jobs, fail) {
  const zones = Object.values(locations);
  const sources = [...sites, ...units];
  const points = [
    ...sources,
    ...zones.map(([lng, lat]) => ({ lng, lat })),
    ...jobs,
  ];
  try {
    const response = await fetch(
      router +
        "/table/v1/driving/" +
        points.map((p) => [p.lng, p.lat].join(",")).join(";") +
        "?annotations=duration,distance&radiuses=" +
        points.map(() => 500).join(";"),
      { signal: AbortSignal.timeout(3000) },
    );
    if (!response.ok) throw Error();
    const { durations, distances } = await response.json();
    function read(table, i, j) {
      const n = table[i][j];
      if (!Number.isFinite(n) || n < 0) throw Error();
      return Math.ceil(n);
    }
    return sources.map(({ lng, lat }, i) => {
      const z = sources.length;
      return {
        times: zones.map((_, j) => read(durations, i, z + j)),
        straight: zones.map(([x, y]) =>
          Math.hypot((lng - x) * 95000, (lat - y) * 111200),
        ),
        back: zones.map((_, j) => read(durations, z + j, i)),
        returnMeters: zones.map((_, j) => read(distances, z + j, i)),
        jobs: jobs.map(
          (_, j) => read(durations, i, z + zones.length + j) || null,
        ),
        options: sites
          .map((s, j) => ({
            site: j,
            meters: read(distances, i, j),
            seconds: read(durations, i, j),
            times: zones.map((_, k) => read(durations, j, z + k)),
          }))
          .filter((m) => m.seconds > 0 && m.meters > 0),
      };
    });
  } catch {
    fail(
      503,
      "Coverage unavailable. Check local road data and vehicle positions.",
    );
  }
}
