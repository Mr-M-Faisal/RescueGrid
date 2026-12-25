"use client";
import { useEffect, useState } from "react";
import { useTranslate } from "@/context/locale";
import { Heatmap } from "@/components/dashboards/demand";
import { dispatchPolicy } from "../../../shared/contracts";

export function useExpired(expires) {
  const [expired, mark] = useState(null);
  useEffect(() => {
    if (!expires) return;
    const timer = window.setTimeout(
      () => mark(expires),
      Math.max(0, expires - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [expires]);
  return !!expires && expired === expires;
}
const amount = (v) => (v == null ? "—" : v.toFixed(2));

export function Tradeoff({ choice }) {
  const tr = useTranslate();
  if (!choice) return null;
  return (
    <div className="tradeoff">
      <p>
        <strong>{tr("Newly outside six minutes")}</strong> ·{" "}
        {choice.lost.map(tr).join(", ") || tr("None")}
      </p>
      <p>
        {tr("Forecast calls at risk")} · {amount(choice.risk)}{" "}
        {choice.extra != null && (
          <>
            {" "}
            / +{choice.extra} {tr("sec")}
          </>
        )}
      </p>
      {choice.gaps.length > 0 && (
        <p>
          <strong>{tr("New 12-minute gaps")}</strong> ·{" "}
          {choice.gaps.map(tr).join(", ")}
        </p>
      )}
    </div>
  );
}

export function Impact({ plan, shown, preview }) {
  const tr = useTranslate();
  const [zone, pick] = useState(0);
  const [after, toggle] = useState(true);
  const { impact } = plan;
  if (!impact) return <p role="status">{tr(plan.unavailable)}</p>;
  const names = Object.keys(impact.choices);
  const name = names.includes(shown) ? shown : names[0];
  const choice = impact.choices[name];
  const time = (r) =>
    r ? r.unit + " · " + (r.seconds || "<1") + " " + tr("sec") : tr("No unit");
  const rows = impact.baseline.map((r, i) => ({
    ...r,
    value: (after ? choice.after[i] : r.before)?.seconds ?? null,
  }));
  return (
    <section className="impact">
      <h3>{tr("Next-call coverage")}</h3>
      <p>
        {tr("Fastest by road")} ·{" "}
        <strong>{plan.best ?? tr("ETA unavailable")}</strong>
      </p>
      {plan.forecast ? (
        <>
          <p>
            {tr("Coverage-aware choice")} ·{" "}
            <strong>{impact.balanced ?? "—"}</strong> · {tr("Forecast #")}
            {plan.forecast}
          </p>
          <p>
            {tr(
              "Road seconds plus 60 seconds per forecast call losing coverage. At most 90 extra travel seconds.",
            )}
          </p>
        </>
      ) : (
        <p>{tr("No compatible forecast. Showing road coverage only.")}</p>
      )}
      <small>
        {tr("Calculation time")} · {plan.elapsed} ms
      </small>
      <details>
        <summary>{tr("Compare zone impacts")}</summary>
        <label>
          {tr("Preview dispatch of")}
          <select value={name} onChange={(e) => preview(e.target.value)}>
            {names.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <Tradeoff choice={choice} />
        <div className="flex flex-wrap gap-2">
          {["Before dispatch", "After dispatch"].map((label, i) => (
            <button
              key={label}
              type="button"
              className="preview"
              aria-pressed={after === !!i}
              onClick={() => toggle(!!i)}
            >
              {tr(label)}
            </button>
          ))}
        </div>
        <Heatmap
          rows={rows}
          selected={zone}
          choose={pick}
          target={dispatchPolicy.target}
        />
        <label>
          {tr("Inspect coverage zone")}
          <select value={zone} onChange={(e) => pick(Number(e.target.value))}>
            {rows.map((r, i) => (
              <option key={r.name} value={i}>
                {tr(r.name)}
              </option>
            ))}
          </select>
        </label>
        <p>
          {tr(rows[zone].name)} · {amount(rows[zone].demand)}{" "}
          {tr("expected calls")}
        </p>
        <p>
          {tr("Before dispatch")} · {time(rows[zone].before)}
          <br />
          {tr("After dispatch")} · {time(choice.after[zone])}
        </p>
        <small>
          {tr(
            "Generic next call. Teal meets six minutes, amber meets twelve, red is beyond twelve or has no unit.",
          )}
        </small>
      </details>
    </section>
  );
}
export function DispatchRecord({ record }) {
  const tr = useTranslate();
  if (!record) return null;
  return (
    <details className="impact">
      <summary>
        {tr("Assignment rationale")} · {record.vehicle}
      </summary>
      <p>
        {tr(record.source)} · {record.elapsed} ms · {tr("Forecast #")}
        {record.forecast ?? "—"}
      </p>
      <p>
        {tr("Coverage-aware choice")} · {record.balanced ?? "—"}
      </p>
      {record.unavailable && <p>{tr(record.unavailable)}</p>}
      <Tradeoff choice={record.choice} />
      {record.batch && (
        <p>
          {tr("Joint plan")} · {tr("Forecast #")}
          {record.batch.forecast} · {record.batch.target} {tr("min")} ·{" "}
          {amount(record.batch.lost)} {tr("expected calls")}
        </p>
      )}
    </details>
  );
}
