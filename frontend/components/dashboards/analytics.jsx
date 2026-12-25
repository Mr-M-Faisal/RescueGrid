"use client";
import { useTranslate } from "@/context/locale";
import { useState, useRef } from "react";
import { BarChart3, Download } from "lucide-react";
import { categories, reportStatuses } from "../../../shared/contracts";
import { api, base } from "@/services/api";
import { Button } from "@/components/ui/button";

const format = (n) =>
  n == null
    ? "—"
    : typeof n === "number"
      ? n.toLocaleString("en-US", { maximumFractionDigits: 3 })
      : n;
const stamp = (t) =>
  new Date(Date.parse(t) + 5 * 3600000)
    .toISOString()
    .slice(0, 19)
    .replace("T", " ");
const labels = {
  Overview: "Overview",
  Incidents: "Case history",
  Fleet: "Ambulances",
  Hospitals: "Hospitals",
  Forecast: "Forecast error",
  Sensitivity: "Disruptions",
  "Zone coverage": "Zone coverage",
  "Paired runs": "Paired runs",
};
const notes = {
  Incidents:
    "One row per original report. Dispatch and arrival are seconds from report to first assignment and first scene arrival across all crews.",
  Fleet:
    "Busy time covers selected assignments through release. Utilization divides those minutes by all duty minutes in the period. A dash indicates no recorded duty or acknowledgement.",
  Hospitals:
    "Each referral attempt counts once. Accepted includes later expiries. Decision and handover receipt times are medians in seconds.",
  Forecast:
    "Separate synthetic history. Mean absolute error in calls per zone-hour. Each zone uses the model selected on validation.",
  Sensitivity:
    "Same 20 seeds and 500 calls per run. Surge compresses six hours into three. Closure blocks access to station 2. Outage removes unit 1. Both restrictions last six hours. Intervals use 2,000 paired bootstrap samples.",
  "Zone coverage":
    "Share of all simulated calls reached in six minutes. D minus C measures the change in percentage points.",
  "Paired runs":
    "Matched 90th percentile arrival times among served calls. Missed percentages use all calls.",
};
function Grid({ sheet }) {
  const tr = useTranslate();

  const [page, go] = useState(0);
  const { name, rows, columns } = sheet;
  if (!rows.length) return <p>{tr("No matching records.")}</p>;
  return (
    <>
      <div
        className="errorsTable"
        role="region"
        tabIndex={0}
        aria-label={tr(name + " results")}
      >
        <table className="comparison">
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col}>{tr(col)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(page * 20, page * 20 + 20).map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) => (
                  <td key={j}>{tr(format(cell))}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > 20 && (
        <div className="reportActions">
          <Button
            variant="outline"
            disabled={!page}
            onClick={() => go(page - 1)}
          >
            {tr("Previous")}
          </Button>
          <span>
            {tr("Page")} {page + 1} {tr("of")} {Math.ceil(rows.length / 20)}
          </span>
          <Button
            variant="outline"
            disabled={(page + 1) * 20 >= rows.length}
            onClick={() => go(page + 1)}
          >
            {tr("Next")}
          </Button>
        </div>
      )}
    </>
  );
}
function Bars({
  title,
  values,
  suffix = "",
  max = Math.max(1, ...values.map((r) => r[1])),
}) {
  const tr = useTranslate();

  if (!values.length) return null;
  return (
    <section className="reportBars">
      <h3>{tr(title)}</h3>
      {values.map(([name, value]) => (
        <div key={name}>
          <span>{tr(name)}</span>
          <div>
            <i style={{ width: (100 * (value ?? 0)) / max + "%" }} />
          </div>
          <b>
            {tr(format(value))}
            {tr(value != null && suffix)}
          </b>
        </div>
      ))}
    </section>
  );
}
function Results({ report }) {
  const tr = useTranslate();

  const [tab, choose] = useState("Overview");
  const sheets = Object.fromEntries(report.snapshot.map((t) => [t.name, t]));
  const sheet = sheets[tab];
  const research = ["Sensitivity", "Zone coverage", "Paired runs"].includes(
    tab,
  );
  return (
    <>
      <div className="eyebrow">
        {tr("Snapshot #")}
        {report.id} · {stamp(report.created_at)} {tr("PKT")}
      </div>
      <p>
        {Object.entries(report.filters)
          .map(([k, v]) => tr(k) + " " + tr(v))
          .join(" · ") || tr("All operational cases")}
      </p>
      <div className="reportActions">
        {Object.keys(labels)
          .filter((k) => sheets[k])
          .map((k) => (
            <Button
              key={k}
              aria-pressed={tab === k}
              variant={tab === k ? "default" : "outline"}
              onClick={() => choose(k)}
            >
              {tr(labels[k])}
            </Button>
          ))}
      </div>
      {research && (
        <p>
          <strong>
            {tr("Study #")}
            {tr(report.filters.study)} {tr("· 4 units · Simulation only")}
          </strong>
          <br />
          {tr(
            "A distance / B road time / C joint dispatch / D joint plus relocation. Case filters do not apply.",
          )}
        </p>
      )}
      {tab === "Overview" ? (
        <>
          <div className="reportKPIs">
            {sheet.rows.map(([name, value]) => (
              <div key={name}>
                {tr(name)}
                <strong>{tr(format(value))}</strong>
              </div>
            ))}
          </div>
          <p>
            {tr(
              "Queue includes cases awaiting verification or a unit. Response is time to first arrival. A missing arrival can indicate ongoing work or incomplete history. Unserved calls are measured in the research study.",
            )}
          </p>
          <Bars
            title={tr("Recent reporting days")}
            values={sheets.Daily.rows.slice(0, 7).map((r) => [r[0], r[1]])}
          />
          <Grid sheet={sheets.Daily} />
        </>
      ) : (
        <>
          <p>{tr(notes[tab])}</p>
          {tab === "Fleet" && (
            <Bars
              title={tr("Share of duty time on selected missions")}
              max={100}
              suffix="%"
              values={sheet.rows.map((r) => [r[0], r[5]])}
            />
          )}
          {tab === "Hospitals" && (
            <Bars
              title={tr("Accepted among decided referrals")}
              max={100}
              suffix="%"
              values={sheet.rows.map((r) => [r[0], r[7]])}
            />
          )}
          {tab === "Sensitivity" && (
            <Bars
              title={tr("Policy D · 90th percentile arrival")}
              suffix=" s"
              values={sheet.rows
                .filter((r) => r[1] === "P90 s")
                .map((r) => [r[0], r[5]])}
            />
          )}
          <Grid key={tab} sheet={sheet} />
        </>
      )}
    </>
  );
}
export function Analytics() {
  const tr = useTranslate();

  const [catalog, set] = useState({ reports: [], zones: [], studies: [] }),
    [report, show] = useState(null),
    [busy, lock] = useState(false),
    [error, warn] = useState("");
  const pending = useRef(null);
  const refresh = async () => set(await api("/analytics"));
  async function run(fn) {
    lock(true);
    warn("");
    try {
      await fn();
    } catch (e) {
      warn(e.message);
    } finally {
      lock(false);
    }
  }
  function generate(e) {
    e.preventDefault();
    const filters = Object.fromEntries(
      [...new FormData(e.currentTarget)].filter(([, v]) => v),
    );
    if (filters.study) filters.study = Number(filters.study);
    if (JSON.stringify(filters) !== JSON.stringify(pending.current?.filters))
      pending.current = { requestId: crypto.randomUUID(), filters };
    run(async () => {
      show(await api("/analytics", pending.current));
      pending.current = null;
      await refresh();
    });
  }
  function download(format) {
    run(async () => {
      const response = await fetch(
        base + "/analytics/" + report.id + "?format=" + format,
        {
          headers: { Authorization: "Bearer " + sessionStorage.token },
          cache: "no-store",
          signal: AbortSignal.timeout(30000),
        },
      );
      if (!response.ok)
        throw Error("Download unavailable. Check your session and retry.");
      const href = URL.createObjectURL(await response.blob());
      const a = document.createElement("a");
      a.href = href;
      a.download = "RescueGrid-" + report.id + "." + format;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(href), 30000);
    });
  }
  return (
    <details
      className="panel reports"
      onToggle={(e) => {
        if (e.currentTarget.open) run(refresh);
      }}
    >
      <summary>{tr("Analytics and reports")}</summary>
      <div className="eyebrow">
        <BarChart3 size={18} /> {tr("Simulation only · Pakistan time")}
      </div>
      <h3>{tr("Operational performance")}</h3>
      <p>
        {tr(
          "Select cases by report date and current status. Leave filters blank for all cases. Generate a new snapshot to include recent changes.",
        )}
      </p>
      <form onSubmit={generate}>
        <div className="fields">
          <label>
            {tr("From date")}
            <input type="date" name="from" min="2000-01-01" />
          </label>
          <label>
            {tr("Through date")}
            <input type="date" name="to" min="2000-01-01" />
          </label>
          {[
            ["zone", "Reporting zone", catalog.zones],
            ["category", "Incident category", categories],
            ["status", "Case status", reportStatuses],
          ].map(([key, title, items]) => (
            <label key={key}>
              {tr(title)}
              <select name={key}>
                <option value="">{tr("All")}</option>
                {items.map((v) => (
                  <option value={v} key={v}>
                    {tr(v)}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label>
            {tr("Research study")}
            <select name="study">
              <option value="">{tr("Latest forecast only")}</option>
              {catalog.studies.map((s) => (
                <option key={s.id} value={s.id}>
                  {tr("Study #")}
                  {s.id} {tr("· Forecast #")}
                  {s.forecast}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="reportActions">
          <Button type="submit" disabled={busy}>
            {tr("Generate report")}
          </Button>
          <Button variant="outline" type="reset" disabled={busy}>
            {tr("Clear filters")}
          </Button>
        </div>
      </form>
      <label>
        {tr("My saved reports")}
        <select
          disabled={busy || !catalog.reports.length}
          value={report?.id || ""}
          onChange={(e) => {
            const id = e.target.value;
            run(async () => show(await api("/analytics/" + id)));
          }}
        >
          <option value="" disabled>
            {tr("Open a snapshot")}
          </option>
          {catalog.reports.map((r) => (
            <option key={r.id} value={r.id}>
              #{r.id} · {stamp(r.created_at)} ·{" "}
              {tr(r.filters.status || "All statuses")}
            </option>
          ))}
        </select>
      </label>
      {busy && <p role="status">{tr("Preparing report…")}</p>}
      {error && <p role="alert">{tr(error)}</p>}
      {report && (
        <section className="reportData">
          <div className="reportActions">
            {["pdf", "xlsx"].map((f) => (
              <Button
                variant="outline"
                disabled={busy}
                key={f}
                onClick={() => download(f)}
              >
                <Download size={16} />
                {tr(f === "pdf" ? "Download PDF" : "Download Excel")}
              </Button>
            ))}
          </div>
          <Results key={report.id} report={report} />
        </section>
      )}
    </details>
  );
}
