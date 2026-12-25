"use client";
import { useTranslate } from "@/context/locale";
import { Inbox, Recovery } from "@/components/accounts/recovery";
import { Reviews, Ledger } from "@/components/reports/review";
import { Choices, Options, usePlan, Eta } from "@/components/dashboards/allocation";
import { Timeline, Tracker } from "@/components/dashboards/mission";
import { useState, useEffect } from "react";
import Geo from "@/components/maps/geo";
import { Button } from "@/components/ui/button";
import { DispatchRecord } from "@/components/dashboards/impact";
import { Failures, Intake } from "@/components/reports/intake";
import { areas, reviewOnly } from "../../../shared/contracts";

export function Driver({ fleet, act, busy }) {
  const tr = useTranslate();

  const unit = fleet[0];
  const [place, choose] = useState("Clock Tower");
  if (!unit) return <p>{tr("No ambulance linked to this account.")}</p>;
  return (
    <section className="panel duty">
      <div>
        <div className="eyebrow">
          {tr("Ambulance")} {unit.code}
        </div>
        <h2>{tr(unit.state)}</h2>
        <p>
          {unit.started_at
            ? tr("Shift started") +
              " " +
              new Date(unit.started_at).toLocaleTimeString()
            : tr("Confirm your test position to join the fleet.")}
        </p>
      </div>
      <label>
        {tr("Simulated position")}
        <select value={place} onChange={(e) => choose(e.target.value)}>
          {Object.keys(areas).map((k) => (
            <option value={k} key={k}>
              {tr(k)}
            </option>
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
        {tr(unit.on_duty ? "Update position" : "Start shift")}
      </Button>
      {unit.on_duty && (
        <Button
          variant="outline"
          disabled={busy || unit.state === "Busy"}
          onClick={() => act("/shift/end", {})}
        >
          {tr("End shift")}
        </Button>
      )}
      {unit.standby && (
        <section className="candidate">
          <strong>
            {tr("Standby request /")} {tr(unit.standby)}
          </strong>
          <p>
            {tr(
              "Simulation only. An emergency assignment takes priority. Stop sharing GPS and publish a simulated position before arrival.",
            )}
          </p>
          {["arrived", "declined"].map((outcome) => (
            <Button
              key={outcome}
              disabled={busy || (outcome === "arrived" && unit.gps)}
              onClick={() =>
                act("/relocation", { order: unit.standby_id, outcome })
              }
            >
              {tr(
                outcome === "arrived"
                  ? "Confirm simulated arrival"
                  : "Decline move",
              )}
            </Button>
          ))}
        </section>
      )}
      {unit.on_duty && <Tracker key={unit.shift} unit={unit} />}
    </section>
  );
}
export function Control({ data, act, busy }) {
  const tr = useTranslate();

  const [selected, choose] = useState(null);
  const queue = data.incidents.filter((i) => i.status !== "Closed");
  const roots = Array.from(new Map(queue.map((i) => [i.root, i])).values());
  const current = queue.find((i) => i.id === selected) || queue[0];
  const plan = usePlan(
    current?.status === "Verified" ? current.id : null,
    null,
    data,
  );
  // Once a report is open, a newer arrival must not replace its controls.
  useEffect(() => {
    if (current && current.id !== selected) choose(current.id);
  }, [current, selected]);
  const [route, showRoute] = useState(null);
  const shown = route?.id === current?.id ? route?.unit : null;
  const preview = (unit) => showRoute({ id: current.id, unit });
  const trip =
    current?.route ??
    (
      plan?.rows?.find((v) => v.name === shown && !v.blocked.length) ||
      plan?.rows?.[0]
    )?.trip;
  const ready = data.fleet.filter((v) => v.state === "Available");
  const [facilities, showFacilities] = useState(true);
  const pins = [
    ...(facilities
      ? [
          ...data.stations.map((s) => ({
            pos: [s.lng, s.lat],
            kind: "station",
            name: tr("Station") + " · " + tr(s.name),
          })),
          ...data.hospitals.map((h) => ({
            pos: [h.lng, h.lat],
            kind: "facility",
            name: tr("Hospital") + " · " + tr(h.name),
          })),
        ]
      : []),
    ...roots.map((i) => ({
      pos: [i.lng, i.lat],
      kind: "incident",
      name: "#" + i.root,
      select: () => choose(i.id),
    })),
    ...data.fleet
      .filter((v) => v.on_duty)
      .map((v) => ({
        unit: v.code,
        sample: v.located_at,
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
    act("/incidents/" + current.id + "/" + action, {
      ...body,
      replaces: current.replaces,
    });
  }
  return (
    <section>
      <Inbox
        data={data}
        act={act}
        busy={busy}
        review={(id) => {
          choose(id);
          document.getElementById("queue-title")?.focus();
        }}
      />
      <Failures rows={data.failures} act={act} busy={busy} choose={choose} />
      <Reviews data={data.reviews} act={act} busy={busy} />
      <div className="stats">
        {[
          ["Open incidents", roots.length],
          [
            "Awaiting verification",
            queue.filter((i) => i.status === "Reported").length,
          ],
          ["Available units", ready.length],
        ].map(([title, n]) => (
          <div key={title}>
            <strong>{n}</strong>
            {tr(title)}
          </div>
        ))}
      </div>
      <div className="control">
        <div>
          <label className="serviceChoice">
            <input
              type="checkbox"
              checked={facilities}
              onChange={(e) => showFacilities(e.target.checked)}
            />
            {tr("Show hospitals and standby stations")}
          </label>
          <Geo
            line={trip?.line}
            pins={pins}
            focus={current && [current.lng, current.lat]}
          />
          <div className="panel">
            <h3>{tr("Ambulance fleet")}</h3>
            {data.fleet.map((v) => (
              <p key={v.code}>
                <strong>
                  {v.code} · {tr(v.state)}
                </strong>{" "}
                {tr(v.standby && tr(" / Standby requested at ") + v.standby)}
                {v.located_at
                  ? (v.gps
                      ? tr(" GPS (") + Math.round(v.accuracy) + tr(" m) at ")
                      : tr(" Simulated position at ")) +
                    new Date(v.located_at).toLocaleTimeString()
                  : ""}
                {tr(v.stale && " - Last point stale")}
              </p>
            ))}
          </div>
        </div>
        <div className="panel">
          <h3 tabIndex={-1} id="queue-title">
            {tr("Incident queue")}
          </h3>
          {current ? (
            <>
              <div className="queue">
                {roots.map((i) => (
                  <button
                    key={i.id}
                    aria-pressed={current.root === i.root}
                    onClick={() => choose(i.id)}
                  >
                    #{i.root} /{" "}
                    {tr(i.requested > 1 ? "Multiple crews" : i.status)}
                  </button>
                ))}
              </div>
              <div className="eyebrow">
                {tr(current.guest ? "Guest" : "Citizen")} •{" "}
                {new Date(current.created_at).toLocaleString()}
                {current.timeline?.length > 0 && (
                  <p>
                    {tr("Last case update")} ·{" "}
                    <bdi>
                      {new Date(current.timeline.at(-1).time).toLocaleString()}
                    </bdi>
                  </p>
                )}
              </div>
              <h3 className="mt-4">{tr(current.category)}</h3>
              <p>
                {current.landmark} · {current.casualties}{" "}
                {tr("initially reported")}
              </p>
              <p>
                {current.lat.toFixed(5)}, {current.lng.toFixed(5)}
              </p>
              {current.correction && (
                <p>
                  {tr("Originally reported")} · {tr(current.original_landmark)}{" "}
                  · {current.original_lat.toFixed(5)},{" "}
                  {current.original_lng.toFixed(5)}
                </p>
              )}
              {current.requested > 1 && (
                <Ledger
                  current={current}
                  incidents={data.incidents}
                  choose={choose}
                />
              )}
              <div className="mt-5">
                {current.status === "Reported" && (
                  <Intake
                    key={"intake-" + current.id}
                    item={current}
                    act={act}
                    busy={busy}
                  />
                )}
                {current.status === "Reported" &&
                  !reviewOnly.includes(current.category) && (
                    <>
                      <p>
                        {tr(
                          "Review the location and report details before confirming.",
                        )}
                      </p>
                      <form
                        key={"verify-" + current.id}
                        onSubmit={(e) => {
                          e.preventDefault();
                          change("verify", {
                            casualties: Number(
                              e.currentTarget.casualties.value,
                            ),
                            needs: new FormData(e.currentTarget).getAll(
                              "needs",
                            ),
                          });
                        }}
                      >
                        <label>
                          {tr("Confirmed casualties")}
                          <input
                            type="number"
                            name="casualties"
                            min="1"
                            max="99"
                            required
                            defaultValue={current.casualties}
                          />
                        </label>
                        <p>
                          {tr(
                            "One independent ambulance mission per casualty.",
                          )}
                        </p>
                        <Options verify />
                        <Button disabled={busy}>{tr("Verify report")}</Button>
                      </form>
                    </>
                  )}
                {current.status === "Verified" && (
                  <Choices
                    key={"choices-" + current.id + "-" + current.replaces}
                    plan={plan}
                    shown={shown}
                    change={change}
                    busy={busy}
                    preview={preview}
                  />
                )}
                <DispatchRecord record={current.dispatch_review} />
                <Eta item={current} />
                <Recovery
                  key={"recovery-" + current.assignment}
                  item={current}
                  act={act}
                  busy={busy}
                  dispatcher
                />
                {!current.issue && current.status === "Assigned" && (
                  <p>
                    {tr("Awaiting acknowledgement from")} {current.vehicle}
                  </p>
                )}
                {current.destination && (
                  <p>
                    {tr(current.destination)} / {tr(current.decision)}
                  </p>
                )}
                <Timeline item={current} />
              </div>
            </>
          ) : (
            <p>{tr("No open incidents")}</p>
          )}
        </div>
      </div>
    </section>
  );
}
