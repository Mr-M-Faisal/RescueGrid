export const base = "http://127.0.0.1:4000";
export async function api(path, body) {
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
    signal: AbortSignal.timeout(path === "/demand" && body ? 70000 : 8000),
  });
  if (response.status === 204) return;
  const result = await response.json();
  if (!response.ok)
    throw Object.assign(Error(result.error), { status: response.status });
  return result;
}
