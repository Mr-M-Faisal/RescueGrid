export const secure =
  typeof window !== "undefined" && window.location.protocol === "https:";
export const base = secure ? "/api" : "http://127.0.0.1:4000";
export async function api(path, body, signal) {
  const response = await fetch(base + path, {
    cache: "no-store",
    method: body ? "POST" : "GET",
    headers: {
      ...(path.startsWith("/guest/")
        ? {}
        : { Authorization: "Bearer " + sessionStorage.token }),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(8000)])
      : AbortSignal.timeout(path === "/demand" && body ? 70000 : 8000),
  });
  // The action wrapper reserves undefined for a paused or failed request.
  if (response.status === 204) return null;
  const result = await response.json();
  if (!response.ok)
    throw Object.assign(Error(result.error), { status: response.status });
  return result;
}
