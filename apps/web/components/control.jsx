import { Choices, Options, usePlan, Eta } from "./allocation";
import { Timeline, Tracker } from "./mission";
import { useState } from "react";
import Geo from "./geo";
import { Button } from "./ui/button";
import { areas } from "../../../packages/contracts";

export function Driver({ fleet, act, busy }) {
  const unit = fleet[0];
  const [place, choose] = useState("Clock Tower");
  if (!unit) return <p>No ambulance linked to this account.</p>;
  return (
    <section className="panel duty">
      <div>
        <div className="eyebrow">Ambulance {unit.code}</div>
        <h2>{unit.state}</h2>
        <p>
          {unit.started_at
            ? "Shift started " + new Date(unit.started_at).toLocaleTimeString()
            : "Confirm your test position to join the fleet."}
        </p>
      </div>
      <label>
        Simulated position
        <select value={place} onChange={(e) => choose(e.target.value)}>
          {Object.keys(areas).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <Button
        disabled={busy}
        onClick={() =>
          act(unit.on_duty ? "/shift/move" : "/shift/start", {
            point: areas[place],
          })
        }
      >
        {unit.on_duty ? "Update position" : "Start shift"}
      </Button>
      {unit.on_duty && (
        <Button
          variant="outline"
          disabled={busy || unit.state === "Busy"}
          onClick={() => act("/shift/end", {})}
        >
          End shift
        </Button>
      )}
      {unit.on_duty && <Tracker key={unit.shift} unit={unit} />}
    </section>
  );
}
export function Control({ data, act, busy }) {
  const [selected, choose] = useState(null);
  const queue = data.incidents.filter((i) => i.status !== "Closed");
  const current = queue.find((i) => i.id === selected) || queue[0];
  const plan = usePlan(
    current?.status === "Verified" ? current.id : null,
    null,
    data,
  );
  const [shown, preview] = useState(null);
  const trip =
    current?.route ?? (plan?.find((v) => v.name === shown) || plan?.[0])?.trip;
  const ready = data.fleet.filter((v) => v.state === "Available");
  const pins = [
    ...queue.map((i) => ({
      pos: [i.lng, i.lat],
      kind: "incident",
      name: "#" + i.id,
      select: () => choose(i.id),
    })),
    ...data.fleet
      .filter((v) => v.on_duty)
      .map((v) => ({
        unit: v.code,
        pos: [v.lng, v.lat],
        kind: v.stale ? "vehicle stale" : "vehicle",
        name:
          v.code +
          " · " +
          v.state +
          (v.stale && v.state === "Busy" ? " (stale)" : ""),
      })),
  ];
  function change(action, body = {}) {
    act("/incidents/" + current.id + "/" + action, body);
  }
  return (
    <section>
      <div className="stats">
        {[
          ["Open incidents", queue.length],
          [
            "Awaiting verification",
            queue.filter((i) => i.status === "Reported").length,
          ],
          ["Available units", ready.length],
        ].map(([title, n]) => (
          <div key={title}>
            <strong>{n}</strong>
            {title}
          </div>
        ))}
      </div>
      <div className="control">
        <div>
          <Geo
            line={trip?.line}
            pins={pins}
            focus={current && [current.lng, current.lat]}
          />
          <div className="panel">
            <h3>Ambulance fleet</h3>
            {data.fleet.map((v) => (
              <p key={v.code}>
                <strong>
                  {v.code} · {v.state}
                </strong>{" "}
                {v.located_at
                  ? (v.gps
                      ? " GPS (" + Math.round(v.accuracy) + " m) at "
                      : " Simulated position at ") +
                    new Date(v.located_at).toLocaleTimeString()
                  : ""}
                {v.stale && " - Last point stale"}
              </p>
            ))}
          </div>
        </div>
        <div className="panel">
          <h3>Incident queue</h3>
          {current ? (
            <>
              <div className="queue">
                {queue.map((i) => (
                  <button
                    key={i.id}
                    aria-pressed={current.id === i.id}
                    onClick={() => choose(i.id)}
                  >
                    #{i.id} · {i.status}
                  </button>
                ))}
              </div>
              <div className="eyebrow">
                {current.guest ? "Guest" : "Citizen"} •{" "}
                {new Date(current.created_at).toLocaleString()}
              </div>
              <h3 className="mt-4">{current.category}</h3>
              <p>
                {current.landmark} · {current.casualties} affected
              </p>
              <p>
                {current.lat.toFixed(5)}, {current.lng.toFixed(5)}
              </p>
              <div className="mt-5">
                {current.status === "Reported" && (
                  <>
                    <p>
                      Review the location and report details before confirming.
                    </p>
                    <form
                      key={current.id}
                      onSubmit={(e) => {
                        e.preventDefault();
                        change("verify", {
                          needs: new FormData(e.currentTarget).getAll("needs"),
                        });
                      }}
                    >
                      <Options verify />
                      <Button disabled={busy}>Verify report</Button>
                    </form>
                  </>
                )}
                {current.status === "Verified" && (
                  <Choices
                    key={current.id}
                    rows={plan}
                    change={change}
                    busy={busy}
                    preview={preview}
                  />
                )}
                <Eta item={current} />
                {current.status === "Assigned" && (
                  <p>Awaiting acknowledgement from {current.vehicle}</p>
                )}
                {current.destination && (
                  <p>
                    {current.destination} / {current.decision}
                  </p>
                )}
                <Timeline item={current} />
              </div>
            </>
          ) : (
            <p>No open incidents</p>
          )}
        </div>
      </div>
    </section>
  );
}
