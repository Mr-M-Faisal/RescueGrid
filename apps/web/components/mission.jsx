import { Travel, usePlan } from "./allocation";
import { useState, useEffect } from "react";
import { Button } from "./ui/button";
import { api } from "../lib/api";
import { within } from "./geo";
const resources = {
  beds: "Emergency beds",
  icu: "ICU beds",
  ventilators: "Ventilators",
};
export function Tracker({ unit }) {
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
    window.addEventListener("pagehide", stop);
    return () => {
      active = false;
      gps.clearWatch(watch);
      document.removeEventListener("visibilitychange", stop);
      window.removeEventListener("pagehide", stop);
    };
  }, [sharing, unit.shift]);
  return (
    <div className="tracking">
      <div>
        <strong>
          {unit.stale
            ? "Stale position • refresh required"
            : unit.gps
              ? "Last position from GPS"
              : "Simulated position"}
        </strong>
        <p>
          Sharing sends your current position to local dispatch while this tab
          is visible. Your last point remains until replaced or duty ends.
        </p>
        <p role="status">{message}</p>
      </div>
      <Button
        variant="outline"
        onClick={() => {
          say("");
          share(!sharing);
        }}
      >
        {sharing ? "Stop sharing" : "Share live GPS"}
      </Button>
    </div>
  );
}
export function Timeline({ item }) {
  return (
    <details className="history">
      <summary>Incident timeline</summary>
      <ol>
        {item.timeline?.map((entry, n) => (
          <li key={n}>
            <strong>{entry.status}</strong> ·{" "}
            {entry.role || (entry.status === "Reported" ? "guest" : "system")} ·{" "}
            {new Date(entry.time).toLocaleString()}
            {entry.detail && <p>{entry.detail}</p>}
          </li>
        ))}
      </ol>
    </details>
  );
}
export function Capacity({ hospital: h, act, busy }) {
  if (!h) return <p>No facility assigned.</p>;
  return (
    <section className="panel">
      <div className="eyebrow">
        Simulated facility · {h.fresh ? "Current" : "Confirmation needed"}
      </div>
      <h2>{h.name}</h2>
      <p>
        Publish free resources only. Exclude all reservations and occupied
        slots. {h.reserved} reserved.{" "}
        {h.updated_at
          ? "Updated " + new Date(h.updated_at).toLocaleString()
          : "No recent inventory."}
      </p>
      <form
        key={h.revision}
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          act("/capacity", {
            revision: h.revision,
            ...Object.fromEntries(
              Object.keys(resources).map((k) => [k, Number(form.get(k))]),
            ),
          });
        }}
      >
        <div className="fields">
          {Object.entries(resources).map(([key, title]) => (
            <label key={key}>
              {title}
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
        <Button disabled={busy}>Publish capacity</Button>
      </form>
    </section>
  );
}
export function Inventory({ hospitals }) {
  return (
    <section className="panel">
      <h3>Hospital availability</h3>
      {hospitals.map((h) => (
        <div key={h.id}>
          <p>
            {h.name} · {h.fresh ? "Current" : "Needs confirmation"}
          </p>
          <div className="stats">
            {Object.entries(resources).map(([k, title]) => (
              <div key={k}>
                <strong>{h[k]}</strong>
                {title}
              </div>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
export function Audit({ entries }) {
  return (
    <section className="panel">
      <div className="eyebrow">Latest 100 changes • Simulation</div>
      <h2>Operations audit</h2>
      {entries.map((entry, n) => (
        <article key={n}>
          <div>
            <strong>{entry.action}</strong>
            <p>
              {Object.entries(entry.details)
                .filter(([, v]) => v !== null)
                .map(([key, v]) => key + " " + v)
                .join(" · ")}
            </p>
          </div>
          <div>
            {entry.role || (entry.action === "Reported" ? "Guest" : "System")}{" "}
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
  const [hospital, select] = useState(hospitals?.[0]?.id),
    [resource, pick] = useState("beds");
  const [note, type] = useState("");
  const options = usePlan(
    role === "paramedic" && i.status === "At scene" ? i.id : null,
    resource,
    hospitals,
  );
  const step = driverSteps[i.status];
  const h = hospitals?.find((row) => row.id === hospital);
  function run(action, data = {}) {
    act("/missions/" + i.id + "/" + action, { referral: i.referral, ...data });
  }
  return (
    <div className="actions">
      {i.destination && (
        <p>
          {i.destination} · {resources[i.resource]} · {i.decision}
        </p>
      )}
      {i.expires_at && (
        <p>Expires {new Date(i.expires_at).toLocaleTimeString()}</p>
      )}
      {i.reference && <p>Handover {i.reference}</p>}
      {role === "driver" && step && (
        <Button disabled={busy} onClick={() => run(step[0])}>
          {step[1]}
        </Button>
      )}
      {role === "paramedic" && i.status === "At scene" && (
        <>
          <h3>Scene to hospital</h3>
          {options?.map((row, n) => (
            <div key={row.id} className="candidate">
              <strong>{row.name}</strong>
              <p>
                {row.blocked.length ? (
                  row.blocked.join(", ")
                ) : (
                  <>
                    {n === 0 && row.trip ? "Recommended / " : ""}
                    <Travel trip={row.trip} />
                  </>
                )}
              </p>
              {!row.blocked.length && (
                <Button variant="outline" onClick={() => select(row.id)}>
                  Select {row.name}
                </Button>
              )}
            </div>
          ))}
          <label>
            Destination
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
            Requested resource
            <select value={resource} onChange={(e) => pick(e.target.value)}>
              {Object.entries(resources).map(([key, title]) => (
                <option key={key} value={key}>
                  {title} · {h?.[key]} free
                </option>
              ))}
            </select>
          </label>
          <Button
            disabled={busy || !h?.fresh || !h[resource]}
            onClick={() => run("refer", { hospital, resource })}
          >
            Request referral
          </Button>
          <details>
            <summary>Close without transport</summary>
            <label>
              Exercise reason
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
              Record no transport
            </Button>
          </details>
        </>
      )}
      {role === "hospital" && i.status === "Referral pending" && (
        <>
          <Button
            disabled={busy || !h?.fresh || !h[i.resource]}
            onClick={() => run("accept")}
          >
            Accept referral
          </Button>
          {(!h?.fresh || !h[i.resource]) && (
            <p>Confirm available capacity before accepting.</p>
          )}
          <label>
            Decline reason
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
            Decline referral
          </Button>
        </>
      )}
      {role === "paramedic" && i.status === "At hospital" && (
        <>
          <p>
            Fictional reference SIM-{i.id}-{i.referral}
          </p>
          <Button
            disabled={busy}
            onClick={() =>
              run("handover", { reference: "SIM-" + i.id + "-" + i.referral })
            }
          >
            Submit handover
          </Button>
        </>
      )}
      {role === "hospital" && i.status === "Handover pending" && (
        <Button disabled={busy} onClick={() => run("receive")}>
          Confirm receipt
        </Button>
      )}
    </div>
  );
}
