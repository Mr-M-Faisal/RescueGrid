import { useState, useEffect, useRef } from "react";
import { Button } from "./ui/button";
import { api } from "../lib/api";
import { Heatmap } from "./demand";
const labels = {
  median: "Median arrival (s)",
  p90: "90th percentile (s)",
  unserved: "Unserved (%)",
  missing: "Unfilled slots",
  reached: "Within 6 min (%)",
  empty: "Empty km",
  relocation: "Relocation km",
  utilization: "Mission utilization (%)",
  ms: "Compute time (ms)",
};
const number = (n) => (n == null ? "Unavailable" : n.toFixed(2));
function Study({ report }) {
  const { metrics, byZone, runs } = report.results;
  const [index, select] = useState(0);
  const run = runs[index];
  return (
    <section className="study">
      <div className="eyebrow">
        Study #{report.id} · Forecast #{report.forecast} · 10,000 synthetic
        calls
      </div>
      <h3>Four dispatch policies</h3>
      <p>
        A uses straight-line distance. B uses road time. C jointly assigns
        simultaneous requests with a coverage penalty. D adds standby reviews
        every 30 simulated minutes.
      </p>
      <p>
        Four units start at{" "}
        {report.inputs.sites
          .slice(0, 4)
          .map((s) => s.name)
          .join(", ")}
        . All policies share calls and roads. Results average 20 runs of 500
        calls. Intervals use 2,000 paired bootstrap samples.
      </p>
      <div
        className="errorsTable"
        role="region"
        aria-label="Policy results"
        tabIndex={0}
      >
        <table className="comparison">
          <thead>
            <tr>
              {[
                "Mean per run",
                "A",
                "B",
                "C",
                "D",
                "D minus C",
                "95% interval",
              ].map((s) => (
                <th key={s}>{s}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {metrics.map((m) => (
              <tr key={m.key}>
                <td>{labels[m.key]}</td>
                {m.values.map((v, i) => (
                  <td key={i}>{number(v)}</td>
                ))}
                <td>{number(m.difference)}</td>
                <td>
                  {number(m.low)} to {number(m.high)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details>
        <summary>Six-minute coverage by zone</summary>
        <div className="errorsTable">
          <table className="comparison">
            <thead>
              <tr>
                <th>Zone</th>
                {["A", "B", "C", "D"].map((k) => (
                  <th key={k}>{k} (%)</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {byZone.map((z) => (
                <tr key={z.name}>
                  <td>{z.name}</td>
                  {z.values.map((v, i) => (
                    <td key={i}>{number(v)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <label>
        Inspect paired run
        <select value={index} onChange={(e) => select(+e.target.value)}>
          {runs.map((r, i) => (
            <option key={i} value={i}>
              Seed {r.seed}
            </option>
          ))}
        </select>
      </label>
      <p>
        90th percentile · C {run.C.p90} s / D {run.D.p90} s. D retained
        positions on {run.D.shortfalls} of {run.D.checks} reviews due to
        coverage constraints.
      </p>
      {run.D.moves.map((m, i) => (
        <p key={i}>
          T+{m.minute} min · SIM-{m.unit} · {report.inputs.sites[m.from].name} →{" "}
          {report.inputs.sites[m.to].name} · {number(m.meters / 1000)} km
        </p>
      ))}
    </section>
  );
}
const travel = (r) =>
  r.seconds == null
    ? "No unit"
    : r.unit + " / " + Math.ceil(r.seconds / 60) + " min";
function Preview({ plan, input, modify, decide, disabled, assign }) {
  const [selected, pick] = useState(0),
    [after, toggle] = useState(true);
  const site = (id) => plan.sites.find((s) => s.id === id)?.name;
  const rows = plan.zones.map((name, i) => ({
    name,
    point: plan.points[i],
    value: (after ? plan.after : plan.before).rows[i].seconds,
  }));
  const target = input.target * 60;
  const gaps = rows.filter((r) => r.value == null || r.value > target);
  const slower = plan.zones.filter(
    (_, i) =>
      plan.before.rows[i].seconds != null &&
      plan.before.rows[i].seconds < plan.after.rows[i].seconds,
  );
  const losses = plan.zones.filter(
    (_, i) =>
      plan.before.rows[i].unit &&
      plan.before.rows[i].unit !== plan.after.rows[i].unit,
  );
  const total = plan.before.rows.reduce((n, r) => n + r.demand, 0);
  return (
    <section className="study">
      <div className="eyebrow">
        Simulated standby · Forecast #{input.forecast} · {plan.units.length}{" "}
        eligible
      </div>
      <h3>
        {number(plan.before.covered)} → {number(plan.after.covered)} of{" "}
        {number(total)} expected calls within {input.target} min
      </h3>
      {!plan.feasible && (
        <p role="alert">
          No feasible move. Keep current positions. Check the 12-minute minimum,
          move limits and pinned sites.
        </p>
      )}
      <div className="split">
        <div>
          <div className="flex flex-wrap gap-2 mb-4">
            {["Current", "Proposed"].map((label, i) => (
              <Button
                key={label}
                aria-pressed={after === !!i}
                variant={after === !!i ? "default" : "outline"}
                onClick={() => toggle(!!i)}
              >
                {label}
              </Button>
            ))}
          </div>
          <Heatmap
            rows={rows}
            selected={selected}
            choose={pick}
            target={target}
          />
          <label>
            Review zone
            <select value={selected} onChange={(e) => pick(+e.target.value)}>
              {plan.zones.map((name, i) => (
                <option value={i} key={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <p>
            {travel(plan.before.rows[selected])} →{" "}
            {travel(plan.after.rows[selected])} ·{" "}
            {number(plan.before.rows[selected].demand)} expected calls
          </p>
          <p>Outside target · {gaps.map((r) => r.name).join(", ") || "None"}</p>
          <p>
            Outside 12 minutes ·{" "}
            {(after ? plan.after : plan.before).gaps
              .map((i) => plan.zones[i])
              .join(", ") || "None"}
          </p>
          <p>Longer road time after moves / {slower.join(", ") || "None"}</p>
          <p>Closest unit changes · {losses.join(", ") || "None"}</p>
        </div>
        <div>
          <h3>Standby recommendations</h3>
          <p>
            At most two moves per shift. Approval requests a simulated move.
            Only driver confirmation changes the position.
          </p>
          {plan.units.map((u) => {
            const move = plan.moves.find((m) => m.name === u.name);
            return (
              <div className="candidate" key={u.name}>
                <strong>
                  {u.name} · {move ? site(move.site) : "Stay"} · {u.moves}/2
                  used
                </strong>
                {move && (
                  <p>
                    {number(move.meters / 1000)} km ·{" "}
                    {Math.ceil(move.seconds / 60)} min
                  </p>
                )}
                <label>
                  Destination for {u.name}
                  <select
                    disabled={disabled || u.moves >= 2}
                    value={
                      input.fixed[u.name] === null
                        ? "stay"
                        : (input.fixed[u.name] ?? "")
                    }
                    onChange={(e) => modify(u.name, e.target.value)}
                  >
                    <option value="">Optimize</option>
                    <option value="stay">Stay here</option>
                    {u.options.map((id) => (
                      <option value={id} key={id}>
                        {site(id)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            );
          })}
          <div className="flex gap-2 flex-wrap">
            <Button
              disabled={disabled || !plan.feasible || !plan.moves.length}
              onClick={() => decide("approve")}
            >
              Approve moves
            </Button>
            <Button
              variant="outline"
              disabled={disabled}
              onClick={() => decide("reject")}
            >
              Reject plan
            </Button>
          </div>
        </div>
      </div>
      <h3>Joint dispatch review</h3>
      <p>
        Alternative to standby moves for the first 12 verified missions. Each
        confirmation rechecks availability. {plan.waiting} without a match.
      </p>
      {!!plan.dispatch.length && (
        <p>
          Forecast calls losing target coverage · {number(plan.lost)}. Zones ·{" "}
          {plan.uncovered.join(", ") || "None"}
        </p>
      )}
      {plan.dispatch.map((p) => (
        <Button
          className="m-1"
          disabled={disabled}
          key={p.incident}
          onClick={() => assign(p)}
        >
          Confirm #{p.incident} with {p.name} · {Math.ceil(p.seconds / 60)} min
        </Button>
      ))}
    </section>
  );
}
export function Standby({ role, live, latest, act, busy, data }) {
  const admin = role === "admin";
  const [catalog, set] = useState({ sites: [], studies: [] }),
    [runs, list] = useState([]),
    [forecast, select] = useState(0),
    [target, threshold] = useState(6);
  const [report, show] = useState(null),
    [preview, view] = useState(null),
    [working, lock] = useState(false),
    [message, say] = useState("");
  const retry = useRef(null);
  const chosen = forecast || runs[0]?.id;
  const disabled = busy || working;
  async function refresh() {
    set(await api("/standby"));
    list(await api("/demand"));
  }
  useEffect(() => {
    refresh().catch((e) => say(e.message));
  }, [live, latest]);
  async function perform(fn) {
    lock(true);
    say("");
    try {
      await fn();
    } catch (e) {
      say(e.message);
    } finally {
      lock(false);
    }
  }
  function analyze(fixed = {}) {
    const input = { forecast: chosen, target, fixed };
    perform(async () => {
      const plan = await api("/standby/preview", input);
      select(input.forecast);
      view({ input, plan, requestId: crypto.randomUUID() });
    });
  }
  function modify(unit, value) {
    const fixed = { ...preview.input.fixed };
    if (value === "") delete fixed[unit];
    else fixed[unit] = value === "stay" ? null : Number(value);
    analyze(fixed);
  }
  function decide(action) {
    perform(async () => {
      await api("/standby/decision", {
        requestId: preview.requestId,
        input: preview.input,
        token: preview.plan.token,
        action,
      });
      view(null);
      say(
        action === "approve"
          ? "Standby requests sent to drivers."
          : "Plan rejected. Positions unchanged.",
      );
    });
  }
  function site(body) {
    perform(async () => {
      await api("/standby/site", body);
      await refresh();
      say("Standby sites updated.");
    });
  }
  return (
    <details
      className="panel demand standby"
      onToggle={(e) => {
        if (e.currentTarget.open) refresh().catch((e) => say(e.message));
      }}
    >
      <summary>Coverage and standby planning</summary>
      <p>
        Simulation only · Six-minute study target · At least one idle unit
        within 12 minutes of every zone after a planned move.
      </p>
      <label>
        Planning forecast
        <select
          disabled={disabled || !runs.length}
          value={chosen || ""}
          onChange={(e) => {
            select(+e.target.value);
            view(null);
          }}
        >
          {!runs.length && (
            <option value="">Train a forecast as admin first</option>
          )}
          {runs.map((r) => (
            <option value={r.id} key={r.id}>
              Forecast #{r.id} · Seed {r.seed}
            </option>
          ))}
        </select>
      </label>
      {message && <p role="status">{message}</p>}
      {!admin ? (
        <>
          <p>
            Use fresh simulated positions. Busy, stale, off-duty and pending
            units are excluded. Refresh after each assignment.
          </p>
          {data.fleet
            .filter((u) => u.standby)
            .map((u) => (
              <p key={u.code}>
                {u.code} · Awaiting arrival at {u.standby}
              </p>
            ))}
          <label>
            Travel target in minutes
            <select
              disabled={disabled}
              value={target}
              onChange={(e) => {
                threshold(+e.target.value);
                view(null);
              }}
            >
              {Array.from({ length: 10 }, (_, i) => (
                <option key={i}>{i + 3}</option>
              ))}
            </select>
          </label>
          <Button disabled={!chosen || disabled} onClick={() => analyze()}>
            Analyze coverage
          </Button>
          {preview && (
            <Preview
              {...preview}
              modify={modify}
              decide={decide}
              disabled={disabled}
              assign={(p) => {
                act("/incidents/" + p.incident + "/assign", {
                  vehicle: p.name,
                  reason:
                    "Dispatcher confirmed joint coverage plan for forecast " +
                    preview.input.forecast,
                });
                view(null);
              }}
            />
          )}
        </>
      ) : (
        <>
          <Button
            disabled={!chosen || disabled}
            onClick={() =>
              perform(async () => {
                if (retry.current?.forecast !== chosen)
                  retry.current = {
                    forecast: chosen,
                    requestId: crypto.randomUUID(),
                  };
                show(await api("/standby/study", retry.current));
                retry.current = null;
                await refresh();
              })
            }
          >
            Compare four policies
          </Button>
          <details className="accuracy">
            <summary>Manage standby sites</summary>
            <p>
              Enable up to eight fictional posts. The first four enabled sites
              in registration order are the starting stations.
            </p>
            {catalog.sites.map((s) => (
              <div key={s.id} className="candidate">
                <strong>
                  {s.name} · {s.lat}, {s.lng}
                </strong>{" "}
                <Button
                  variant="outline"
                  disabled={disabled}
                  onClick={() => site({ id: s.id, enabled: !s.enabled })}
                >
                  {s.enabled ? "Disable" : "Enable"} {s.name}
                </Button>
              </div>
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const { name, lng, lat } = Object.fromEntries(
                  new FormData(e.currentTarget),
                );
                site({ name, lng: +lng, lat: +lat });
              }}
            >
              <label>
                Fictional site name
                <input name="name" required minLength={3} maxLength={40} />
              </label>
              <label>
                Longitude
                <input
                  name="lng"
                  type="number"
                  min="73.064"
                  max="73.137"
                  step="any"
                  required
                />
              </label>
              <label>
                Latitude
                <input
                  name="lat"
                  type="number"
                  min="31.401"
                  max="31.446"
                  step="any"
                  required
                />
              </label>
              <Button disabled={disabled}>Register standby site</Button>
            </form>
          </details>
        </>
      )}
      <label>
        Saved comparisons
        <select
          disabled={!catalog.studies.length || disabled}
          value={report?.id || ""}
          onChange={(e) => {
            const id = e.target.value;
            perform(async () => show(await api("/standby/study/" + id)));
          }}
        >
          <option disabled value="">
            Select a study
          </option>
          {catalog.studies.map((r) => (
            <option key={r.id} value={r.id}>
              Study #{r.id} · Forecast #{r.forecast}
            </option>
          ))}
        </select>
      </label>
      {working && <p role="status">Checking the exercise…</p>}
      {report && <Study key={report.id} report={report} />}
    </details>
  );
}
