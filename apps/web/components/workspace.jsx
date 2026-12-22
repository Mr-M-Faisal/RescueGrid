"use client";
import { useState, useEffect, useRef } from "react";
import { io } from "socket.io-client";
import { roles } from "../../../packages/contracts";
import { Button } from "./ui/button";
import { base, api } from "../lib/api";
import { Report } from "./report";
import { Control, Driver } from "./control";
export default function Workspace({ role }) {
  const login = role === "login";
  const [selected, select] = useState("citizen"),
    [data, set] = useState(null),
    [error, warn] = useState(""),
    [busy, lock] = useState(false),
    [live, connect] = useState(false);
  const refresh = useRef(null);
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

    try {
      const result = await api(path, body);
      if (login) {
        sessionStorage.token = result.token;
        location.assign("/" + result.role);
        return;
      }
      await refresh.current();
    } catch (e) {
      warn(e.message);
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
    <div aria-live="polite">{error && <p className="error">{error}</p>}</div>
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
          {role === "citizen" && <Report refresh={() => refresh.current()} />}
          {role === "dispatcher" && (
            <Control data={data} act={act} busy={busy} />
          )}
          {role === "driver" && (
            <Driver fleet={data.fleet} act={act} busy={busy} />
          )}
          {["citizen", "dispatcher", "driver"].includes(role) ? (
            <>
              <h3 className="mt-8">Incident history</h3>
              {!data.incidents.length && <p>No incidents yet.</p>}
              {data.incidents
                .filter((i) => role !== "dispatcher" || i.status === "Closed")
                .map((i) => (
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
                    {role === "driver" && i.status !== "Closed" && (
                      <p>
                        {i.lat.toFixed(5)}, {i.lng.toFixed(5)}
                      </p>
                    )}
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
