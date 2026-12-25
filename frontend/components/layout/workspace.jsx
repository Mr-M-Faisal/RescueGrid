"use client";
import { useTranslate } from "@/context/locale";

import { Signup, Account, Administration } from "@/components/accounts/accounts";
import { Inbox, Recovery } from "@/components/accounts/recovery";
import { Registry, Eta } from "@/components/dashboards/allocation";
import { Standby } from "@/components/dashboards/standby";
import { Analytics } from "@/components/dashboards/analytics";
import { Demand } from "@/components/dashboards/demand";
import { Exercises } from "@/components/dashboards/exercises";
import { Mission, Capacity, Inventory, Audit, Timeline } from "@/components/dashboards/mission";

import { useState, useEffect, useRef } from "react";
import { io } from "socket.io-client";
import { roles } from "../../../shared/contracts";
import { Button } from "@/components/ui/button";
import { base, api, secure } from "@/services/api";
import { Clarification } from "@/components/reports/intake";
import { Report } from "@/components/reports/report";
import { Control, Driver } from "@/components/dashboards/control";
export default function Workspace({ role }) {
  const tr = useTranslate();

  const login = role === "login";
  const [signup, register] = useState(false),
    [address, fill] = useState("");
  const hosted = process.env.NEXT_PUBLIC_HOSTED;
  const [selected, select] = useState(hosted ? "registered" : "citizen"),
    [data, set] = useState(null),
    [error, warn] = useState(""),
    [busy, lock] = useState(false),
    [live, connect] = useState(false);
  const [paused, pause] = useState(false),
    [synced, sync] = useState(""),
    [denied, deny] = useState(false);
  const [recovered, showRecovery] = useState("");
  const [latest, announce] = useState(null);
  const refresh = useRef(null);
  useEffect(() => {
    if (login) {
      const query = new URLSearchParams(location.search).get("role");
      if (!hosted && Object.hasOwn(roles, query)) select(query);
      return;
    }
    if (!sessionStorage.token) {
      location.replace("/login?role=" + role);
      return;
    }
    let active = true,
      fetching = false,
      pending = false,
      blocked = false,
      generation = 0;
    let cursor = null,
      eventCursor = 0,
      reconcile = false;
    const socket = io(secure ? window.location.origin : base, {
      auth: { token: sessionStorage.token },
    });
    function offline() {
      reconcile = true;
      generation++;
      pause(true);
      connect(false);
      socket.disconnect();
    }
    async function load() {
      if (!active || blocked) return;
      if (!navigator.onLine) {
        offline();
        return;
      }
      if (fetching) {
        pending = true;
        return;
      }
      fetching = true;
      const current = generation;
      try {
        const after = reconcile && cursor !== null ? cursor : null;
        const since = reconcile ? eventCursor : null;
        const query =
          since === null
            ? ""
            : (after === null ? "?" : "?after=" + after + "&") +
              "sinceEvent=" +
              since;
        const result = await api("/dashboard/" + role + query);
        if (active && generation === current) {
          if (since !== null) {
            reconcile = false;
            const events = new Set(result.missedEvents?.map((e) => e.id)).size;
            const notices = new Set(result.recovered?.map((n) => n.id)).size;
            showRecovery(
              events || notices
                ? {
                    events,
                    notices: notices + (result.moreRecovered ? "+" : ""),
                  }
                : null,
            );
          }
          for (const item of result.incidents)
            for (const event of item.timeline || [])
              eventCursor = Math.max(eventCursor, event.id);
          if (result.notifications) {
            cursor = Math.max(
              cursor ?? 0,
              ...result.notifications.map((n) => n.id),
            );
          }
          set(result);
          pause(false);
          sync(new Date().toLocaleTimeString());
        }
      } catch (e) {
        if (active && generation === current) {
          if (e.status === 401 || e.status === 403) {
            blocked = true;
            socket.disconnect();
            set(null);
            deny(true);
            warn(e.message);
            if (e.status === 401) sessionStorage.removeItem("token");
          } else pause(true);
        }
      } finally {
        fetching = false;
        if (pending) {
          pending = false;
          load();
        }
      }
    }
    function resume() {
      if (!document.hidden && !blocked) {
        if (navigator.onLine && !socket.connected) socket.connect();
        load();
      }
    }
    refresh.current = load;
    socket.on("connect", () => {
      connect(true);
      load();
    });
    socket.on("disconnect", (reason) => {
      connect(false);
      reconcile = true;
      if (reason === "io server disconnect") load();
    });
    socket.on("connect_error", () => {
      connect(false);
      load();
    });
    socket.on("refresh", load);
    socket.on("inbox", load);
    socket.on("forecast", announce);
    const interval = setInterval(
      () => {
        if (!document.hidden && navigator.onLine) load();
      },
      role === "admin" ? 15000 : 5000,
    );
    window.addEventListener("online", resume);
    window.addEventListener("offline", offline);
    document.addEventListener("visibilitychange", resume);
    load();
    return () => {
      clearInterval(interval);
      active = false;
      window.removeEventListener("online", resume);
      window.removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", resume);
      socket.disconnect();
    };
  }, [role, login]);
  async function act(path, body) {
    if (!login && paused) return;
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
      return result;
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
    <div aria-live="polite">
      {error && <p className="error">{tr(error)}</p>}
    </div>
  );
  if (login && signup)
    return (
      <main className="wrap">
        <Signup
          cancel={() => register(false)}
          done={(email) => {
            fill(email);
            select("registered");
            register(false);
          }}
        />
      </main>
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
          <div className="eyebrow">{tr("Local simulation")}</div>
          <h2>{tr("Sign in")}</h2>
          {!hosted && (
            <label>
              {tr("Demo account")}
              <select value={selected} onChange={(e) => select(e.target.value)}>
                <option value="registered">{tr("Registered account")}</option>
                {Object.entries(roles).map(([k, v]) => (
                  <option value={k} key={k}>
                    {tr(v)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {selected === "registered" && (
            <label>
              {tr("Demo address")}
              <input
                name="account"
                autoComplete="username"
                type="email"
                required
                defaultValue={address}
              />
            </label>
          )}
          <label>
            {tr("Demo password")}
            <input
              required
              type="password"
              name="password"
              autoComplete="current-password"
            />
          </label>
          <p>
            {tr(
              selected === "registered"
                ? "Use the password set for your simulation account."
                : "Use DEMO_PASSWORD from your local .env file.",
            )}
          </p>
          {message}
          <Button disabled={busy}>{tr("Open dashboard")}</Button>
          <Button
            type="button"
            disabled={busy}
            variant="outline"
            onClick={() => {
              warn("");
              register(true);
            }}
          >
            {tr("Create citizen account")}
          </Button>
        </form>
      </main>
    );
  return (
    <main className="wrap work">
      <div className="flex justify-between items-center">
        <div className="eyebrow">
          {tr("Simulation •")} {tr(live ? "Live updates" : "Disconnected")}
        </div>
        <Button variant="outline" onClick={logout}>
          {tr("Sign out")}
        </Button>
      </div>
      {message}
      {denied ? (
        <a href={"/login?role=" + role}>{tr("Sign in again")}</a>
      ) : (
        <>
          {synced && (
            <small>
              {tr("Last refresh")} <bdi>{synced}</bdi>
            </small>
          )}
          {paused ? (
            <div className="notice" role="alert">
              {tr("Updates paused. Data may be outdated.")}{" "}
              <Button onClick={() => refresh.current()}>
                {tr("Retry now")}
              </Button>
            </div>
          ) : (
            !data && <p role="status">{tr("Refreshing…")}</p>
          )}
        </>
      )}
      {data && (
        <div inert={paused}>
          <h2>
            {tr(roles[role])} {tr("dashboard")}
          </h2>
          <Account account={data.account} />
          {recovered && (
            <p role="status">
              {tr("Recovered alerts")} · {recovered.notices} /{" "}
              {tr("Case updates")} · {recovered.events}
            </p>
          )}
          {role === "hospital" && <Inbox data={data} act={act} busy={busy} />}
          {role === "admin" && (
            <Administration data={data} act={act} busy={busy} />
          )}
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
            <>
              <Driver fleet={data.fleet} act={act} busy={busy} />
              <Inbox data={data} act={act} busy={busy} />
            </>
          )}
          {role === "hospital" && (
            <Capacity hospital={data.hospitals[0]} act={act} busy={busy} />
          )}
          {["dispatcher", "paramedic"].includes(role) && (
            <Inventory hospitals={data.hospitals} act={act} busy={busy} />
          )}
          {role === "admin" ? (
            <>
              <Registry
                organizations={data.organizations}
                rows={data.registry}
                act={act}
                busy={busy}
              />
              <Audit entries={data.audit} />
            </>
          ) : (
            <>
              <h3 className="mt-8">{tr("Mission records")}</h3>
              {!data.incidents.length && <p>{tr("No incidents yet.")}</p>}
              {data.incidents
                .filter((i) => role !== "dispatcher" || i.status === "Closed")
                .map((i) => (
                  <article key={i.id} className="panel">
                    <div>
                      <div className="eyebrow">
                        #{i.id} • {tr(i.status)} {i.vehicle}
                      </div>
                      <h3>
                        {tr(i.category)}
                        {i.landmark && " / " + i.landmark}
                      </h3>
                      <p>
                        {new Date(i.created_at).toLocaleString()}{" "}
                        {tr("· People initially reported")} {i.casualties}
                      </p>
                      {i.requested > 1 && (
                        <p>
                          {tr(
                            role === "citizen"
                              ? i.finished +
                                  " of " +
                                  i.requested +
                                  " missions closed"
                              : "Incident #" +
                                  i.root +
                                  " / casualty " +
                                  i.slot +
                                  " of " +
                                  i.requested,
                          )}
                        </p>
                      )}
                      {role === "citizen" && (
                        <Clarification item={i} act={act} busy={busy} />
                      )}
                      <Eta item={i} />
                      {role === "citizen" && i.requested > 1 && (
                        <p>{tr("Original report history")}</p>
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
                    {role === "driver" && (
                      <Recovery
                        key={i.assignment}
                        item={i}
                        act={act}
                        busy={busy}
                      />
                    )}
                    {role === "driver" &&
                      !i.issue &&
                      i.status === "Assigned" && (
                        <Button
                          disabled={busy}
                          onClick={() =>
                            act("/incidents/" + i.id + "/acknowledge", {
                              assignment: i.assignment,
                            })
                          }
                        >
                          {tr("Acknowledge mission")}
                        </Button>
                      )}
                  </article>
                ))}
            </>
          )}
        </div>
      )}
    </main>
  );
}
