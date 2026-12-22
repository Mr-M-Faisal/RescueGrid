"use client";
import { useState, useEffect, useRef } from "react";
import { io } from "socket.io-client";
import { roles, categories, areas } from "../../../packages/contracts";
import { Button } from "./ui/button";
const base = "http://127.0.0.1:4000";
async function api(path, body) {
  const response = await fetch(base + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + sessionStorage.token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  if (response.status === 204) return;
  const result = await response.json();
  if (!response.ok) throw Error(result.error);
  return result;
}
export default function Workspace({ role }) {
  const login = role === "login";
  const [selected, select] = useState("citizen"),
    [data, set] = useState(null),
    [error, warn] = useState(""),
    [busy, lock] = useState(false),
    [live, connect] = useState(false),
    [notice, say] = useState("");
  const request = useRef(null),
    refresh = useRef(null);
  useEffect(() => {
    if (login) {
      const query = new URLSearchParams(location.search).get("role");
      if (Object.hasOwn(roles, query)) select(query);
      return;
    }
    if (!sessionStorage.token) {
      location.replace("/login?role=" + role);
      return;
    }
    let active = true,
      version = 0;
    async function load() {
      const seq = ++version;
      try {
        const result = await api("/dashboard/" + role);
        if (active && seq === version) {
          set(result);
          warn("");
        }
      } catch (e) {
        if (active && seq === version) {
          set(null);
          warn(e.message);
        }
      }
    }
    refresh.current = load;
    const socket = io(base, { auth: { token: sessionStorage.token } });
    socket.on("connect", () => {
      connect(true);
      load();
    });
    socket.on("disconnect", () => connect(false));
    socket.on("refresh", load);
    load();
    return () => {
      active = false;
      socket.disconnect();
    };
  }, [role, login]);
  async function act(path, body) {
    lock(true);
    warn("");
    say("");
    try {
      const result = await api(path, body);
      if (login) {
        sessionStorage.token = result.token;
        location.assign("/" + result.role);
        return;
      }
      if (path === "/reports") {
        request.current = null;
        say("Test report #" + result.id + " saved.");
      }
      await refresh.current();
    } catch (e) {
      warn(
        (path === "/reports"
          ? "Submission unconfirmed. Retry with the same details. "
          : "") + e.message,
      );
    } finally {
      lock(false);
    }
  }
  async function logout() {
    try {
      await api("/logout", {});
    } catch {
      /* Clear this tab even if disconnected. */
    }
    sessionStorage.removeItem("token");
    location.replace("/");
  }
  const message = (
    <div aria-live="polite">
      {error && <p className="error">{error}</p>}
      {notice && <p>{notice}</p>}
    </div>
  );
  if (login)
    return (
      <main className="wrap">
        <form
          className="panel login"
          onSubmit={(e) => {
            e.preventDefault();
            act("/login", {
              email: selected + "@rescuegrid.test",
              password: e.currentTarget.password.value,
            });
          }}
        >
          <div className="eyebrow">Local simulation</div>
          <h2>Sign in</h2>
          <label>
            Demo account
            <select value={selected} onChange={(e) => select(e.target.value)}>
              {Object.entries(roles).map(([k, v]) => (
                <option value={k} key={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            Demo password
            <input
              required
              type="password"
              name="password"
              autoComplete="current-password"
            />
          </label>
          <p>Use DEMO_PASSWORD from your local .env file.</p>
          {message}
          <Button disabled={busy}>Open dashboard</Button>
        </form>
      </main>
    );
  function report(e) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.target));
    if (!request.current)
      request.current = {
        ...form,
        casualties: Number(form.casualties),
        requestId: crypto.randomUUID(),
      };
    act("/reports", request.current);
  }
  return (
    <main className="wrap work">
      <div className="flex justify-between items-center">
        <div className="eyebrow">
          Simulation • {live ? "Live updates" : "Disconnected"}
        </div>
        <Button variant="outline" onClick={logout}>
          Sign out
        </Button>
      </div>
      {message}
      {data && (
        <>
          <h2>{roles[role]} dashboard</h2>
          {role === "citizen" && (
            <form onSubmit={report} className="panel">
              <h3>Report a test incident</h3>
              <p>Fictional locations only. This will not summon help.</p>
              <fieldset className="fields" disabled={busy || !!request.current}>
                <label>
                  Category
                  <select name="category">
                    {categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Test location
                  <select name="landmark">
                    {Object.keys(areas).map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  People affected
                  <input
                    required
                    type="number"
                    name="casualties"
                    min="1"
                    max="99"
                    defaultValue="1"
                  />
                </label>
              </fieldset>
              <Button disabled={busy}>
                {request.current ? "Retry report" : "Submit test report"}
              </Button>
            </form>
          )}
          {["citizen", "dispatcher", "driver"].includes(role) ? (
            <>
              <h3 className="mt-8">Incident history</h3>
              {!data.incidents.length && <p>No incidents yet.</p>}
              {data.incidents.map((i) => (
                <article key={i.id} className="panel">
                  <div>
                    <div className="eyebrow">
                      #{i.id} • {i.status} {i.vehicle}
                    </div>
                    <h3>
                      {i.category} · {i.landmark}
                    </h3>
                    <p>
                      {new Date(i.created_at).toLocaleString()} · People
                      affected {i.casualties}
                    </p>
                  </div>
                  {role === "dispatcher" &&
                    i.status === "Reported" &&
                    (data.fleet.length ? (
                      data.fleet.map((v) => (
                        <Button
                          disabled={busy}
                          key={v.code}
                          onClick={() =>
                            act("/incidents/" + i.id + "/assign", {
                              vehicle: v.code,
                            })
                          }
                        >
                          Assign {v.code}
                        </Button>
                      ))
                    ) : (
                      <p>Waiting for a unit</p>
                    ))}
                  {role === "driver" && i.status === "Assigned" && (
                    <Button
                      disabled={busy}
                      onClick={() =>
                        act("/incidents/" + i.id + "/acknowledge", {})
                      }
                    >
                      Acknowledge mission
                    </Button>
                  )}
                  {role === "dispatcher" && i.status === "Acknowledged" && (
                    <Button
                      disabled={busy}
                      variant="outline"
                      onClick={() => act("/incidents/" + i.id + "/close", {})}
                    >
                      End simulation & release unit
                    </Button>
                  )}
                </article>
              ))}
            </>
          ) : (
            <p>
              {
                {
                  admin: "Fleet and account management",
                  paramedic: "Patient handover",
                  hospital: "Capacity and referral management",
                }[role]
              }{" "}
              will be added in a later milestone.
            </p>
          )}
        </>
      )}
    </main>
  );
}
