import { useEffect, useState, useRef } from "react";
import { api } from "../lib/api";
import { Button } from "./ui/button";

import { demandWindow } from "../../../packages/contracts";
const { trainHours, validationHours, testHours } = demandWindow;
const testStart = trainHours + validationHours;
const names = { average: "Weekday average", boost: "Gradient boosting" };
const colors = ["#dcefe9", "#91d5c9", "#268779", "#115454"];
const band = (x) => (x < 1 ? 0 : x < 2 ? 1 : x < 4 ? 2 : 3);
const display = (x) => x.toFixed(2);
const date = (stamp, offset = 0) =>
  new Date(Date.parse(stamp) + 3600000 * (offset + 5))
    .toISOString()
    .slice(0, 16)
    .replace("T", " ");
const project = ([x, y]) => [(x - 73.06) * 8000, (31.45 - y) * 9400];

// Clip the display rectangle to the points closer to this site than any other.
function cell([x, y], sites) {
  let vertices = [
    [0, 0],
    [640, 0],
    [640, 460],
    [0, 460],
  ];
  for (const [a, b] of sites) {
    if (x === a && y === b) continue;
    // Signed projection onto the perpendicular bisector normal.
    const distance = ([u, v]) =>
      (u - (a + x) / 2) * (a - x) + (v - (b + y) / 2) * (b - y);
    const polygon = [];
    vertices.forEach((p, i) => {
      const q = vertices[(i + 1) % vertices.length],
        d = distance(p),
        e = distance(q);
      if (d <= 0) polygon.push(p);
      if ((d <= 0 && e > 0) || (e <= 0 && d > 0))
        polygon.push(p.map((v, j) => v + ((q[j] - v) * d) / (d - e)));
    });
    vertices = polygon;
  }
  return vertices.map((p) => p.join(",")).join(" ");
}
export function Heatmap({ rows, selected, choose, target }) {
  const sites = rows.map((r) => project(r.point));
  return (
    <div>
      <svg
        className="heat"
        viewBox="0 0 640 460"
        aria-label="Faisalabad simulation zones, north up"
      >
        {rows.map((r, i) => {
          // Offset labels that would otherwise cross a nearby cell boundary.
          const [x, y] =
              {
                "Clock Tower": [96, 320],
                "University Road": [72, 92],
                "Sector 3": [236, 296],
                "D Ground": [422, 401],
                "Sector 1": [204, 128],
              }[r.name] || sites[i],
            level = target
              ? r.value == null || r.value > 720
                ? 3
                : r.value > target
                  ? 2
                  : 0
              : band(r.value);
          const label = target
            ? r.value == null
              ? "Gap"
              : Math.ceil(r.value / 60) + " min"
            : display(r.value) + " calls";
          return (
            <g
              key={r.name}
              tabIndex="0"
              role="button"
              aria-label={r.name + ", " + label}
              aria-pressed={selected === i}
              onClick={() => choose(i)}
              onKeyDown={(e) => {
                if (["Enter", " "].includes(e.key)) {
                  e.preventDefault();
                  choose(i);
                }
              }}
            >
              <polygon
                points={cell(sites[i], sites)}
                fill={
                  target
                    ? ["#91d5c9", null, "#995100", "#943741"][level]
                    : colors[level]
                }
              />
              <text x={x} y={y - 4} fill={level > 1 ? "white" : "#123b38"}>
                {r.name === "University Road" ? "Univ. Road" : r.name}
              </text>
              <text
                x={x}
                y={y + 24}
                fill={level > 1 ? "white" : "#123b38"}
                fontSize="22"
              >
                {target ? label : display(r.value)}
              </text>
            </g>
          );
        })}
      </svg>
      {target ? (
        <p>
          Teal within target / Amber outside target / Red beyond 12 min or no
          unit
        </p>
      ) : (
        <div className="bands">
          {["Under 1", "1 to <2", "2 to <4", "4+"].map((v, i) => (
            <span key={v}>
              <i style={{ background: colors[i] }} />
              {v}
            </span>
          ))}
        </div>
      )}
      <p>
        {target ? "Road time" : "Calls per hour"} · North up · Illustrative
        zones around fictional sites
      </p>
    </div>
  );
}

function Report({ run }) {
  const { periods, zones, sklearn } = run.snapshot;
  const [hour, seek] = useState(testHours),
    [past, toggle] = useState(false);
  const [index, choose] = useState(null);
  const rows = zones.map((z, i) => ({
    ...z,
    i,
    value: past ? z.counts[testStart + hour - 1] : z.estimates[z.winner][hour],
  }));
  const sorted = [...rows].sort((a, b) => b.value - a.value);
  const current = rows[index ?? sorted[0].i];
  const recent = current.counts.slice(testStart + hour - 24, testStart + hour);
  const max = Math.max(...recent, 1);
  const mean = (key) =>
    (
      zones.reduce((sum, z) => sum + z.test[key || z.winner], 0) / zones.length
    ).toFixed(3);
  const when = date(periods[2], hour);
  return (
    <section className="demandResult">
      <div className="eyebrow">
        Run #{run.id} · Seed {run.seed} · Synthetic time in PKT
      </div>
      <h2>
        {past ? "Previous hour" : "Next hour"} ·{" "}
        {date(periods[2], hour - (past ? 1 : 0))}
      </h2>
      <div className="flex gap-2 flex-wrap">
        {[false, true].map((v) => (
          <Button
            key={String(v)}
            variant={past === v ? "default" : "outline"}
            aria-pressed={past === v}
            onClick={() => toggle(v)}
          >
            {v ? "Past calls" : "Forecast"}
          </Button>
        ))}
        <Button variant="outline" onClick={() => seek(testHours)}>
          Latest hour
        </Button>
      </div>
      <label>
        Forecast origin · {when}
        <input
          type="range"
          aria-label="Forecast origin"
          min="0"
          max={testHours}
          value={hour}
          onChange={(e) => seek(Number(e.target.value))}
        />
      </label>
      <div className="split">
        <Heatmap rows={rows} selected={current.i} choose={choose} />
        <div>
          <div className="eyebrow">
            {past ? "Recorded" : "Expected"} across ten zones
          </div>
          <h2>{display(rows.reduce((s, r) => s + r.value, 0))} calls</h2>
          <p>
            Highest demand · {sorted[0].name} ({display(sorted[0].value)})
          </p>
          <label>
            Inspect zone
            <select value={current.i} onChange={(e) => choose(+e.target.value)}>
              {sorted.map((r) => (
                <option key={r.name} value={r.i}>
                  {r.name} · {display(r.value)}
                </option>
              ))}
            </select>
          </label>
          <h3>{current.name}</h3>
          <p>
            {names[current.winner]} predicts{" "}
            <strong>
              {display(current.estimates[current.winner][hour])} calls
            </strong>{" "}
            for {when}.{" "}
            {hour === testHours
              ? "Outcome pending."
              : "Observed in replay: " + current.counts[testStart + hour] + "."}
          </p>
          <p>
            Weekday average {display(current.estimates.average[hour])} /
            Boosting {display(current.estimates.boost[hour])}
          </p>
          <div className="eyebrow">Last 24 completed hours</div>
          <div className="demandBars">
            {recent.map((count, j) => (
              <span
                key={j}
                title={
                  date(periods[2], hour - 24 + j) + " · " + count + " calls"
                }
                style={{ height: Math.max(2, (count / max) * 100) + "%" }}
              >
                <b>{count}</b>
              </span>
            ))}
          </div>
          <p>
            {recent.reduce((a, b) => a + b, 0)} calls · Peak of{" "}
            {Math.max(...recent)} per hour
          </p>
        </div>
      </div>
      <details className="accuracy">
        <summary>Forecast error report and training period</summary>
        <p>
          Training from {periods[0].slice(0, 10)}, validation from{" "}
          {periods[1].slice(0, 10)}, held-out week from{" "}
          {periods[2].slice(0, 10)} until {periods[3].slice(0, 10)} exclusive.
          All boundaries are midnight PKT.
        </p>
        <p>
          Lower mean absolute error (MAE) wins in each zone on validation. The
          held-out report below covers the entire test week, independent of the
          slider. Values are calls per zone per hour.
        </p>
        <div className="stats">
          {[
            ["Average", mean("average")],
            ["Boosting", mean("boost")],
            ["Selected", mean()],
          ].map(([title, value]) => (
            <div key={title}>
              <strong>{value}</strong>
              {title} · Test MAE
            </div>
          ))}
        </div>
        <div
          className="errorsTable"
          tabIndex={0}
          role="region"
          aria-label="Zone errors"
        >
          <table className="comparison">
            <thead>
              <tr>
                <th>Zone</th>
                <th>
                  Average MAE
                  <br />
                  Validation
                </th>
                <th>
                  Boost MAE
                  <br />
                  Validation
                </th>
                <th>Selected model</th>
                <th>
                  Selected MAE
                  <br />
                  Test
                </th>
              </tr>
            </thead>
            <tbody>
              {zones.map((z) => (
                <tr key={z.name}>
                  <td>{z.name}</td>
                  <td>{z.validation.average.toFixed(3)}</td>
                  <td>{z.validation.boost.toFixed(3)}</td>
                  <td>{names[z.winner]}</td>
                  <td>{z.test[z.winner].toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          {((testStart + testHours) * zones.length).toLocaleString("en-US")}{" "}
          hourly observations · scikit-learn {sklearn} · Hour, weekday, prior
          counts and six-hour mean. Estimated demand does not direct vehicle
          movements.
        </p>
      </details>
    </section>
  );
}
export function Demand({ role, latest, live }) {
  const [runs, list] = useState([]),
    [run, show] = useState(null),
    [busy, lock] = useState(false),
    [error, warn] = useState("");
  const pending = useRef(null);
  useEffect(() => {
    let active = true;
    api("/demand")
      .then((rows) => {
        if (active) list(rows);
      })
      .catch((e) => {
        if (active) warn(e.message);
      });
    return () => {
      active = false;
    };
  }, [latest, live]);
  async function load(id, seed) {
    lock(true);
    warn("");
    try {
      if (!id && pending.current?.seed !== seed)
        pending.current = { seed, requestId: crypto.randomUUID() };
      const result = id
        ? await api("/demand/" + id)
        : await api("/demand", pending.current);
      if (!id) pending.current = null;
      show(result);
      list(await api("/demand"));
    } catch (e) {
      warn(e.message);
    } finally {
      lock(false);
    }
  }
  return (
    <details className="panel demand">
      <summary>Demand forecasts · Faisalabad</summary>
      <p>
        Simulation only. Explore the next hour using eleven weeks of fictional
        calls. Each zone uses the model with lower validation error.
      </p>
      {role === "admin" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load(null, Number(e.currentTarget.seed.value));
          }}
        >
          <label>
            History seed
            <input
              name="seed"
              type="number"
              defaultValue={42}
              required
              min="0"
              max="2147483647"
            />
          </label>
          <Button disabled={busy}>Train and compare</Button>
        </form>
      )}
      {busy && <p role="status">Preparing forecast…</p>}
      {error && <p role="alert">{error}</p>}
      <label>
        Saved forecasts
        <select
          disabled={busy || !runs.length}
          value={run?.id || ""}
          onChange={(e) => load(+e.target.value)}
        >
          <option disabled value="">
            {runs.length
              ? "Choose a saved run"
              : "Awaiting an admin training run"}
          </option>
          {runs.map((r) => (
            <option key={r.id} value={r.id}>
              #{r.id} · Seed {r.seed} ·{" "}
              {new Date(r.created_at).toLocaleString()}
            </option>
          ))}
        </select>
      </label>
      {run && <Report key={run.id} run={run} />}
    </details>
  );
}
