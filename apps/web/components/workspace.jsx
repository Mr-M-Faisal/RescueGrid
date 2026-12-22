"use client";
import { Registry, Eta } from "./allocation";
import { Standby } from "./standby";
import { Analytics } from "./analytics";
import { Demand } from "./demand";
import { Exercises } from "./exercises";
import { Mission, Capacity, Inventory, Audit, Timeline } from "./mission";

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
  const [latest, announce] = useState(null);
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
    socket.on("forecast", announce);
    const interval = [
      "dispatcher",
      "driver",
      "hospital",
      "paramedic",
      "citizen",
    ].includes(role)
      ? setInterval(load, 5000)
      : null;
    load();
    return () => {
      clearInterval(interval);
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
              email:
                selected === "registered"
                  ? e.currentTarget.account.value.trim().toLowerCase()
                  : selected + "@rescuegrid.test",
              password: e.currentTarget.password.value,
            });
          }}
        >
          <div className="eyebrow">Local simulation</div>
          <h2>Sign in</h2>
          <label>
            Demo account
            <select value={selected} onChange={(e) => select(e.target.value)}>
              <option value="registered">Registered staff account</option>
              {Object.entries(roles).map(([k, v]) => (
                <option value={k} key={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          {selected === "registered" && (
            <label>
              Demo address
              <input name="account" type="email" required />
            </label>
          )}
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
          {["dispatcher", "admin"].includes(role) && (
            <>
              <Analytics />
              <Demand role={role} live={live} latest={latest} />
              <Standby
                role={role}
                live={live}
                latest={latest}
                act={act}
                busy={busy}
                data={data}
              />
            </>
          )}
          {["dispatcher", "admin"].includes(role) && <Exercises />}
          {role === "citizen" && <Report refresh={() => refresh.current()} />}
          {role === "dispatcher" && (
            <Control data={data} act={act} busy={busy} />
          )}
          {role === "driver" && (
            <Driver fleet={data.fleet} act={act} busy={busy} />
          )}
          {role === "hospital" && (
            <Capacity hospital={data.hospitals[0]} act={act} busy={busy} />
          )}
          {["dispatcher", "paramedic"].includes(role) && (
            <Inventory hospitals={data.hospitals} />
          )}
          {role === "admin" ? (
            <>
              <Registry rows={data.registry} act={act} busy={busy} />
              <Audit entries={data.audit} />
            </>
          ) : (
            <>
              <h3 className="mt-8">Mission records</h3>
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
                        {i.category}
                        {i.landmark && " / " + i.landmark}
                      </h3>
                      <p>
                        {new Date(i.created_at).toLocaleString()} · People
                        initially reported {i.casualties}
                      </p>
                      {i.requested > 1 && (
                        <p>
                          {role === "citizen"
                            ? i.finished +
                              " of " +
                              i.requested +
                              " missions closed"
                            : "Incident #" +
                              i.root +
                              " / casualty " +
                              i.slot +
                              " of " +
                              i.requested}
                        </p>
                      )}
                      <Eta item={i} />
                      {role === "citizen" && i.requested > 1 && (
                        <p>Original report history</p>
                      )}
                      <Timeline item={i} />
                    </div>
                    {["driver", "paramedic", "hospital"].includes(role) &&
                      i.status !== "Closed" && (
                        <Mission
                          key={i.status}
                          role={role}
                          item={i}
                          act={act}
                          busy={busy}
                          hospitals={data.hospitals}
                        />
                      )}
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
          )}
        </>
      )}
    </main>
  );
}
