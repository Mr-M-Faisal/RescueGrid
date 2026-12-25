"use client";
import { useTranslate } from "@/context/locale";
import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/services/api";
import { useExpired } from "@/components/dashboards/impact";
import { Heatmap } from "@/components/dashboards/demand";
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
  const tr = useTranslate();

  const { metrics, byZone, runs } = report.results;
  const [index, select] = useState(0);
  const run = runs[index];
  return (
    <section className="study">
      <div className="eyebrow">
        {tr("Study #")}
        {report.id} {tr("· Forecast #")}
        {report.forecast} {tr("· 10,000 synthetic calls")}
      </div>
      <h3>{tr("Four dispatch policies")}</h3>
      <p>
        {tr(
          "A uses straight-line distance. B uses road time. C jointly assigns simultaneous requests with a coverage penalty. D adds standby reviews every 30 simulated minutes.",
        )}
      </p>
      <p>
        {tr("Four units start at")}{" "}
        {report.inputs.sites
          .slice(0, 4)
          .map((s) => s.name)
          .join(", ")}
        {tr(
          ". All policies share calls and roads. Results average 20 runs of 500 calls. Intervals use 2,000 paired bootstrap samples.",
        )}
      </p>
      <div
        className="errorsTable"
        role="region"
        aria-label={tr("Policy results")}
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
                <th key={s}>{tr(s)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {metrics.map((m) => (
              <tr key={m.key}>
                <td>{tr(labels[m.key])}</td>
                {m.values.map((v, i) => (
                  <td key={i}>{number(v)}</td>
                ))}
                <td>{number(m.difference)}</td>
                <td>
                  {number(m.low)} {tr("to")} {number(m.high)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details>
        <summary>{tr("Six-minute coverage by zone")}</summary>
        <div className="errorsTable">
          <table className="comparison">
            <thead>
              <tr>
                <th>{tr("Zone")}</th>
                {["A", "B", "C", "D"].map((k) => (
                  <th key={k}>{tr(k)} (%)</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {byZone.map((z) => (
                <tr key={z.name}>
                  <td>{tr(z.name)}</td>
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
        {tr("Inspect paired run")}
        <select value={index} onChange={(e) => select(+e.target.value)}>
          {runs.map((r, i) => (
            <option key={i} value={i}>
              {tr("Seed")} {r.seed}
            </option>
          ))}
        </select>
      </label>
      <p>
        {tr("90th percentile · C")} {tr(run.C.p90)} {tr("s / D")}{" "}
        {tr(run.D.p90)} {tr("s. D retained positions on")}{" "}
        {tr(run.D.shortfalls)} {tr("of")} {tr(run.D.checks)}{" "}
        {tr("reviews due to coverage constraints.")}
      </p>
      {run.D.moves.map((m, i) => (
        <p key={i}>
          {tr("T+")}
          {m.minute} {tr("min · SIM-")}
          {tr(m.unit)} · {tr(report.inputs.sites[m.from].name)} →{" "}
          {tr(report.inputs.sites[m.to].name)} · {number(m.meters / 1000)}{" "}
          {tr("km")}
        </p>
      ))}
    </section>
  );
}
const travel = (r) =>
  r.seconds == null
    ? "No unit"
    : r.unit + " / " + Math.ceil(r.seconds / 60) + " min";
function Preview({ plan, input, modify, decide, disabled: locked, assign }) {
  const expired = useExpired(plan.expires);
  const disabled = locked || expired;
  const tr = useTranslate();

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
        {tr("Simulated standby · Forecast #")}
        {input.forecast} · {tr(plan.units.length)} {tr("eligible")}
      </div>
      <h3>
        {number(plan.before.covered)} → {number(plan.after.covered)} {tr("of")}{" "}
        {number(total)} {tr("expected calls within")} {tr(input.target)}{" "}
        {tr("min")}
      </h3>
      {expired && (
        <p role="alert">{tr("Plan changed. Review a fresh preview.")}</p>
      )}
      {plan.dispatchOnly && (
        <p>
          {tr("Joint dispatch only. Standby placement supports four units.")}
        </p>
      )}
      {!plan.dispatchOnly && !plan.feasible && (
        <p role="alert">
          {tr(
            "No feasible move. Keep current positions. Check the 12-minute minimum, move limits and pinned sites.",
          )}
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
                {tr(label)}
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
            {tr("Review zone")}
            <select value={selected} onChange={(e) => pick(+e.target.value)}>
              {plan.zones.map((name, i) => (
                <option value={i} key={name}>
                  {tr(name)}
                </option>
              ))}
            </select>
          </label>
          <p>
            {tr(travel(plan.before.rows[selected]))} →{" "}
            {tr(travel(plan.after.rows[selected]))} ·{" "}
            {number(plan.before.rows[selected].demand)} {tr("expected calls")}
          </p>
          <p>
            {tr("Outside target ·")}{" "}
            {gaps
              .map((r) => r.name)
              .map(tr)
              .join(", ") || tr("None")}
          </p>
          <p>
            {tr("Outside 12 minutes ·")}{" "}
            {(after ? plan.after : plan.before).gaps
              .map((i) => plan.zones[i])
              .map(tr)
              .join(", ") || tr("None")}
          </p>
          <p>
            {tr("Longer road time after moves /")}{" "}
            {tr(slower.map(tr).join(", ") || tr("None"))}
          </p>
          <p>
            {tr("Closest unit changes ·")}{" "}
            {tr(losses.map(tr).join(", ") || tr("None"))}
          </p>
        </div>
        <div>
          {!plan.dispatchOnly && (
            <>
              <h3>{tr("Standby recommendations")}</h3>
              <p>
                {tr(
                  "At most two moves per shift. Approval requests a simulated move. Only driver confirmation changes the position.",
                )}
              </p>
              {plan.units.map((u) => {
                const move = plan.moves.find((m) => m.name === u.name);
                return (
                  <div className="candidate" key={u.name}>
                    <strong>
                      {tr(u.name)} · {tr(move ? site(move.site) : "Stay")} ·{" "}
                      {u.moves}
                      {tr("/2 used")}
                    </strong>
                    {move && (
                      <p>
                        {number(move.meters / 1000)} {tr("km ·")}{" "}
                        {Math.ceil(move.seconds / 60)} {tr("min")}
                      </p>
                    )}
                    <label>
                      {tr("Destination for")} {tr(u.name)}
                      <select
                        disabled={disabled || u.moves >= 2}
                        value={
                          input.fixed[u.name] === null
                            ? "stay"
                            : (input.fixed[u.name] ?? "")
                        }
                        onChange={(e) => modify(u.name, e.target.value)}
                      >
                        <option value="">{tr("Optimize")}</option>
                        <option value="stay">{tr("Stay here")}</option>
                        {u.options.map((id) => (
                          <option value={id} key={id}>
                            {tr(site(id))}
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
                  {tr("Approve moves")}
                </Button>
                <Button
                  variant="outline"
                  disabled={disabled}
                  onClick={() => decide("reject")}
                >
                  {tr("Reject plan")}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
      <h3>{tr("Joint dispatch review")}</h3>
      <p>
        {tr(
          "Up to eight units and twelve verified slots. Distinct incidents come first. Refresh after each confirmation.",
        )}{" "}
        {tr(plan.waiting)} {tr("without a match.")}
      </p>
      {plan.excluded.map((r) => (
        <p key={r.id}>
          #{r.id} · {tr(r.reason)}
        </p>
      ))}
      {!!plan.dispatch.length && (
        <p>
          {tr("Forecast calls losing target coverage ·")} {number(plan.lost)}
          {tr(". Zones ·")}{" "}
          {tr(plan.uncovered.map(tr).join(", ") || tr("None"))}
        </p>
      )}
      {plan.dispatch.map((p) => (
        <Button
          className="m-1"
          disabled={disabled}
          key={p.incident}
          onClick={() => assign(p)}
        >
          {tr("Confirm #")}
          {tr(p.incident)} {tr("with")} {tr(p.name)} ·{" "}
          {Math.ceil(p.seconds / 60)} {tr("min")}
        </Button>
      ))}
    </section>
  );
}
export function Standby({ role, live, latest, act, busy, data }) {
  const tr = useTranslate();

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
      <summary>{tr("Coverage and standby planning")}</summary>
      <p>
        {tr(
          "Simulation only · Six-minute study target · At least one idle unit within 12 minutes of every zone after a planned move.",
        )}
      </p>
      <label>
        {tr("Planning forecast")}
        <select
          disabled={disabled || !runs.length}
          value={chosen || ""}
          onChange={(e) => {
            select(+e.target.value);
            view(null);
          }}
        >
          {!runs.length && (
            <option value="">{tr("Train a forecast as admin first")}</option>
          )}
          {runs.map((r) => (
            <option value={r.id} key={r.id}>
              {tr("Forecast #")}
              {r.id} {tr("· Seed")} {r.seed}
            </option>
          ))}
        </select>
      </label>
      {message && <p role="status">{tr(message)}</p>}
      {!admin ? (
        <>
          <p>
            {tr(
              "Use fresh simulated positions. Busy, stale, off-duty and pending units are excluded. Refresh after each assignment.",
            )}
          </p>
          {data.fleet
            .filter((u) => u.standby)
            .map((u) => (
              <p key={u.code}>
                {u.code} {tr("· Awaiting arrival at")} {tr(u.standby)}
              </p>
            ))}
          <label>
            {tr("Travel target in minutes")}
            <select
              disabled={disabled}
              value={target}
              onChange={(e) => {
                threshold(+e.target.value);
                view(null);
              }}
            >
              {Array.from({ length: 10 }, (_, i) => (
                <option key={i}>{tr(i + 3)}</option>
              ))}
            </select>
          </label>
          <Button disabled={!chosen || disabled} onClick={() => analyze()}>
            {tr("Analyze coverage")}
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
                  joint: { input: preview.input, token: preview.plan.token },
                  replaces: data.incidents.find((i) => i.id === p.incident)
                    ?.replaces,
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
            {tr("Compare four policies")}
          </Button>
          <details className="accuracy">
            <summary>{tr("Manage standby sites")}</summary>
            <p>
              {tr(
                "Enable up to eight fictional posts. The first four enabled sites in registration order are the starting stations.",
              )}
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
                  {tr(s.enabled ? "Disable" : "Enable")} {s.name}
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
                {tr("Fictional site name")}
                <input name="name" required minLength={3} maxLength={40} />
              </label>
              <label>
                {tr("Longitude")}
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
                {tr("Latitude")}
                <input
                  name="lat"
                  type="number"
                  min="31.401"
                  max="31.446"
                  step="any"
                  required
                />
              </label>
              <Button disabled={disabled}>{tr("Register standby site")}</Button>
            </form>
          </details>
        </>
      )}
      <label>
        {tr("Saved comparisons")}
        <select
          disabled={!catalog.studies.length || disabled}
          value={report?.id || ""}
          onChange={(e) => {
            const id = e.target.value;
            perform(async () => show(await api("/standby/study/" + id)));
          }}
        >
          <option disabled value="">
            {tr("Select a study")}
          </option>
          {catalog.studies.map((r) => (
            <option key={r.id} value={r.id}>
              {tr("Study #")}
              {r.id} {tr("· Forecast #")}
              {r.forecast}
            </option>
          ))}
        </select>
      </label>
      {working && <p role="status">{tr("Checking the exercise…")}</p>}
      {report && <Study key={report.id} report={report} />}
    </details>
  );
}
