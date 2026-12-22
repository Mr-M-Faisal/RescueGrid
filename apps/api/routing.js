// Routing stays on loopback. Never send private coordinates to a hosted router.
export async function route(from, to) {
  if (!from || !to || ![...from, ...to].every(Number.isFinite)) return null;
  try {
    const response = await fetch(
      "http://127.0.0.1:5050/route/v1/driving/" +
        from.join(",") +
        ";" +
        to.join(",") +
        "?overview=simplified&geometries=geojson&radiuses=500;500",
      { signal: AbortSignal.timeout(1500) },
    );
    if (!response.ok) return null;
    const { routes } = await response.json();
    const r = routes?.[0];
    if (
      !Number.isFinite(r?.duration) ||
      r.duration <= 0 ||
      !Number.isFinite(r.distance) ||
      r.distance <= 0 ||
      !r.geometry?.coordinates?.length
    )
      return null;
    return {
      seconds: Math.ceil(r.duration),
      meters: Math.ceil(r.distance),
      line: r.geometry.coordinates,
    };
  } catch {
    return null;
  }
}
export async function rank(rows, origin, kind) {
  const ranked = await Promise.all(
    rows.map(async (row) => {
      const pos = [row.lng, row.lat];
      const trip = row.blocked.length
        ? null
        : await route(...(kind === "unit" ? [pos, origin] : [origin, pos]));
      return { ...row, trip };
    }),
  );
  ranked.sort((a, b) =>
    a.blocked.length > 0 !== b.blocked.length > 0
      ? a.blocked.length
        ? 1
        : -1
      : (a.trip?.seconds ?? Infinity) - (b.trip?.seconds ?? Infinity) ||
        String(a.name).localeCompare(String(b.name)),
  );
  return ranked;
}
export function summary(rows) {
  return rows.map(({ name, blocked, trip, nearby }) => ({
    name,
    blocked,
    nearby,
    seconds: trip?.seconds ?? null,
    meters: trip?.meters ?? null,
  }));
}
