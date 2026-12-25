"use client";
import { useTranslate } from "@/context/locale";
import { Travel, usePlan, PlanError } from "@/components/dashboards/allocation";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/services/api";
import { within } from "@/components/maps/geo";
const resources = {
  beds: "Emergency beds",
  icu: "ICU beds",
  ventilators: "Ventilators",
};
export function Tracker({ unit }) {
  const tr = useTranslate();

  const [sharing, share] = useState(false),
    [message, say] = useState("");
  useEffect(() => {
    if (!sharing) return;
    let active = true;
    function stop() {
      share(false);
      say("GPS paused. Restart sharing when ready.");
    }
    const gps = navigator.geolocation;
    if (!gps || document.hidden) {
      stop();
      return;
    }
    const watch = gps.watchPosition(
      async ({ coords, timestamp }) => {
        if (!active || document.hidden) return;
        const point = [coords.longitude, coords.latitude];
        if (!within(point)) {
          say("Outside the exercise area. No position sent.");
          return;
        }
        try {
          await api("/shift/move", {
            point,
            accuracy: coords.accuracy,
            sampledAt: Math.floor(timestamp),
            shift: unit.shift,
          });
          if (active)
            say("GPS shared at " + new Date(timestamp).toLocaleTimeString());
        } catch (e) {
          if (active) say("GPS update failed. " + e.message);
        }
      },
      (e) => {
        if (active) {
          say("GPS unavailable. Check permission or use simulation.");
          if (e.code === 1) share(false);
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
    );
    document.addEventListener("visibilitychange", stop);
    window.addEventListener("offline", stop);
    window.addEventListener("pagehide", stop);
    return () => {
      active = false;
      gps.clearWatch(watch);
      document.removeEventListener("visibilitychange", stop);
      window.removeEventListener("offline", stop);
      window.removeEventListener("pagehide", stop);
    };
  }, [sharing, unit.shift]);
  return (
    <div className="tracking">
      <div>
        <strong>
          {tr(
            unit.stale
              ? "Stale position • refresh required"
              : unit.gps
                ? "Last position from GPS"
                : "Simulated position",
          )}
        </strong>
        <p>
          {tr(
            "Sharing sends your current position to local dispatch while this tab is visible. Your last point remains until replaced or duty ends.",
          )}
        </p>
        <p role="status">{tr(message)}</p>
      </div>
      <Button
        variant="outline"
        onClick={() => {
          say("");
          share(!sharing);
        }}
      >
        {tr(sharing ? "Stop sharing" : "Share live GPS")}
      </Button>
    </div>
  );
}
export function Timeline({ item }) {
  const tr = useTranslate();

  return (
    <details className="history">
      <summary>{tr("Incident timeline")}</summary>
      <ol>
        {item.timeline?.map((entry, n) => (
          <li key={n}>
            <strong>{tr(entry.status)}</strong> ·{" "}
            {tr(
              entry.role || (entry.status === "Reported" ? "guest" : "system"),
            )}{" "}
            · {new Date(entry.time).toLocaleString()}
            {entry.detail && <p>{entry.detail}</p>}
          </li>
        ))}
      </ol>
    </details>
  );
}
export function Capacity({ hospital: h, act, busy }) {
  const tr = useTranslate();

  if (!h) return <p>{tr("No facility assigned.")}</p>;
  return (
    <section className="panel">
      <div className="eyebrow">
        {tr("Simulated facility ·")}{" "}
        {tr(h.fresh ? "Current" : "Confirmation needed")}
      </div>
      <h2>{h.name}</h2>
      <p>
        {tr(
          "Publish free resources only. Exclude all reservations and occupied slots.",
        )}{" "}
        {h.reserved} {tr("reserved.")}{" "}
        {h.updated_at
          ? tr("Updated") + " " + new Date(h.updated_at).toLocaleString()
          : tr("No recent inventory.")}
      </p>
      <form
        key={h.revision}
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          act("/capacity", {
            revision: h.revision,
            services: form.getAll("services"),
            ...Object.fromEntries(
              Object.keys(resources).map((k) => [k, Number(form.get(k))]),
            ),
          });
        }}
      >
        <div className="fields">
          {Object.entries(resources).map(([key, title]) => (
            <label key={key}>
              {tr(title)}
              <input
                type="number"
                name={key}
                required
                min="0"
                max="999"
                defaultValue={h[key]}
              />
            </label>
          ))}
        </div>
        <fieldset>
          <legend>{tr("Services accepting referrals")}</legend>
          {Object.entries(resources).map(([k, title]) => (
            <label className="serviceChoice" key={k}>
              <input
                type="checkbox"
                name="services"
                value={k}
                defaultChecked={h.services.includes(k)}
              />
              {tr(title)}
            </label>
          ))}
        </fieldset>
        <Button disabled={busy}>{tr("Publish capacity")}</Button>
      </form>
    </section>
  );
}
function Age({ row }) {
  const tr = useTranslate();
  return (
    <small>
      {row.age_seconds == null ? (
        tr("No recent inventory.")
      ) : (
        <>
          {tr("Capacity age")} · {Math.floor(row.age_seconds / 60)} {tr("min")}{" "}
          {row.age_seconds % 60} {tr("sec")}
        </>
      )}
    </small>
  );
}
function Request({ act, busy, path, body, title }) {
  const tr = useTranslate();
  const [sent, mark] = useState(false);
  return (
    <Button
      variant="outline"
      disabled={busy || sent}
      onClick={async () => {
        if ((await act(path, body)) !== undefined) mark(true);
      }}
    >
      {tr(sent ? "Request sent" : title)}
    </Button>
  );
}
export function Inventory({ hospitals, act, busy }) {
  const tr = useTranslate();

  return (
    <section className="panel">
      <h3>{tr("Hospital availability")}</h3>
      {hospitals.map((h) => (
        <div key={h.id}>
          <p>
            {h.name} · {tr(h.fresh ? "Current" : "Needs confirmation")}{" "}
            <Age row={h} />
          </p>
          {!h.fresh && (
            <Request
              key={h.revision}
              path={"/capacity/" + h.id + "/request"}
              body={{ revision: h.revision }}
              title="Request capacity confirmation"
              act={act}
              busy={busy}
            />
          )}
          <div className="stats">
            {Object.entries(resources).map(([k, title]) => (
              <div key={k}>
                <strong>
                  {h.services.includes(k) ? tr(h[k]) : tr("Paused")}
                </strong>
                {tr(title)}
              </div>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
export function Audit({ entries }) {
  const tr = useTranslate();

  return (
    <section className="panel">
      <div className="eyebrow">{tr("Latest 100 changes • Simulation")}</div>
      <h2>{tr("Operations audit")}</h2>
      {entries.map((entry, n) => (
        <article key={n}>
          <div>
            <strong>{tr(entry.action)}</strong>
            <p>
              {Object.entries(entry.details)
                .filter(([, v]) => v !== null)
                .map(([key, v]) => key + " " + v)
                .join(" · ")}
            </p>
          </div>
          <div>
            {tr(
              entry.role || (entry.action === "Reported" ? "Guest" : "System"),
            )}{" "}
            {entry.actor && "#" + entry.actor}
            <p>{new Date(entry.occurred_at).toLocaleString()}</p>
          </div>
        </article>
      ))}
    </section>
  );
}
const driverSteps = {
  Acknowledged: ["depart", "Depart for scene"],
  "En route": ["scene", "Arrived at scene"],
  Accepted: ["transport", "Start transport"],
  Transporting: ["arrive", "Arrived at hospital"],
  Completed: ["ready", "Confirm readiness"],
};
export function Mission({ role, item: i, act, busy, hospitals }) {
  const tr = useTranslate();

  const [hospital, select] = useState(hospitals?.[0]?.id),
    [resource, pick] = useState("beds");
  const [note, type] = useState("");
  const options = usePlan(
    role === "paramedic" && i.status === "At scene" ? i.id : null,
    resource,
    hospitals,
  );
  const [reference, editReference] = useState("SIM-" + i.id + "-" + i.referral);
  const step = driverSteps[i.status];
  const h = hospitals?.find((row) => row.id === hospital);
  function run(action, data = {}) {
    act("/missions/" + i.id + "/" + action, {
      referral: i.referral,
      assignment: i.assignment,
      ...data,
    });
  }
  return (
    <div className="actions">
      {["driver", "paramedic"].includes(role) && i.assignment && (
        <Request
          key={i.assignment}
          path={"/crew/" + i.id + "/contact"}
          body={{ assignment: i.assignment }}
          title="Request dispatcher contact"
          act={act}
          busy={busy}
        />
      )}
      {i.destination && (
        <p>
          {tr(i.destination)} · {tr(resources[i.resource])} · {tr(i.decision)}
        </p>
      )}
      {i.expires_at && (
        <p>
          {tr("Expires")} {new Date(i.expires_at).toLocaleTimeString()}
        </p>
      )}
      {i.reference && (
        <p>
          {tr("Handover")} {i.reference}
        </p>
      )}
      {role === "driver" && !i.issue && step && (
        <Button disabled={busy} onClick={() => run(step[0])}>
          {tr(step[1])}
        </Button>
      )}
      {role === "paramedic" && i.status === "At scene" && (
        <>
          <h3>{tr("Scene to hospital")}</h3>
          {options?.retry ? (
            <PlanError retry={options.retry} />
          ) : (
            options?.map((row, n) => (
              <div key={row.id} className="candidate">
                <strong>{row.name}</strong> <Age row={row} />
                <p>
                  {row.blocked.length ? (
                    row.blocked.map(tr).join(", ")
                  ) : (
                    <>
                      {tr(n === 0 && row.trip ? "Recommended / " : "")}
                      <Travel trip={row.trip} samePin={row.samePin} />
                    </>
                  )}
                </p>
                {!row.blocked.length && (
                  <Button variant="outline" onClick={() => select(row.id)}>
                    {tr("Select")} {row.name}
                  </Button>
                )}
              </div>
            ))
          )}
          <label>
            {tr("Destination")}
            <select
              value={hospital}
              onChange={(e) => select(Number(e.target.value))}
            >
              {hospitals.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {tr("Requested resource")}
            <select value={resource} onChange={(e) => pick(e.target.value)}>
              {Object.entries(resources).map(([key, title]) => (
                <option key={key} value={key}>
                  {tr(title)} · {tr(h?.[key])} {tr("free")}
                </option>
              ))}
            </select>
          </label>
          <Button
            disabled={
              busy ||
              !h?.fresh ||
              !h.services.includes(resource) ||
              !h[resource]
            }
            onClick={() => run("refer", { hospital, resource })}
          >
            {tr("Request referral")}
          </Button>
          <details>
            <summary>{tr("Close without transport")}</summary>
            <label>
              {tr("Exercise reason")}
              <input
                value={note}
                maxLength={100}
                onChange={(e) => type(e.target.value)}
              />
            </label>
            <Button
              disabled={busy || note.trim().length < 3}
              onClick={() => run("noTransport", { reason: note })}
            >
              {tr("Record no transport")}
            </Button>
          </details>
        </>
      )}
      {role === "hospital" && i.status === "Referral pending" && (
        <>
          <Button
            disabled={
              busy ||
              !h?.fresh ||
              !h.services.includes(i.resource) ||
              !h[i.resource]
            }
            onClick={() => run("accept")}
          >
            {tr("Accept referral")}
          </Button>
          {(!h?.fresh ||
            !h.services.includes(i.resource) ||
            !h[i.resource]) && (
            <p>{tr("Confirm available capacity before accepting.")}</p>
          )}
          <label>
            {tr("Decline reason")}
            <input
              value={note}
              maxLength={100}
              onChange={(e) => type(e.target.value)}
            />
          </label>
          <Button
            disabled={busy || note.trim().length < 3}
            variant="outline"
            onClick={() => run("decline", { reason: note })}
          >
            {tr("Decline referral")}
          </Button>
        </>
      )}
      {role === "paramedic" && i.status === "At hospital" && (
        <>
          <label>
            {tr("Fictional reference SIM-")}
            <input
              dir="ltr"
              value={reference}
              maxLength={36}
              onChange={(e) => editReference(e.target.value.toUpperCase())}
            />
          </label>
          <Button
            disabled={busy || !/^SIM-[A-Z0-9-]{1,32}$/.test(reference)}
            onClick={() => run("handover", { reference })}
          >
            {tr("Submit handover")}
          </Button>
        </>
      )}
      {role === "hospital" && i.status === "Handover pending" && (
        <Button disabled={busy} onClick={() => run("receive")}>
          {tr("Confirm receipt")}
        </Button>
      )}
    </div>
  );
}
