import { useEffect, useState } from "react";
import { Button } from "./ui/button";
import { api } from "../lib/api";

const minutes = (value) =>
  value === null ? "Unavailable" : (value / 60).toFixed(1) + " min";
function metrics(frames, key) {
  const results = frames.map((f) => f[key]);
  const times = results
    .map((f) => f.response)
    .filter((n) => n !== null)
    .sort((a, b) => a - b);
  const percentile = (p) =>
    times.length ? times[Math.ceil(times.length * p) - 1] : null;
  return [
    minutes(percentile(0.5)),
    minutes(percentile(0.9)),
    results.length - times.length + " / " + results.length,
    results.reduce((n, f) => n + f.missing, 0),
    results.filter((f) => f.response !== null && f.response <= 480).length +
      " / " +
      results.length,
    (results.reduce((n, f) => n + f.meters, 0) / 1000).toFixed(1) + " km",
  ];
}
const labels = [
  "Median arrival",
  "90th percentile",
  "Unserved calls",
  "Unfilled casualty slots",
  "Within 8 minutes",
  "Outbound distance",
];
const disruptions = {
  none: "No disruption",
  delay: "Unit 1 delayed by 10 min",
  outage: "Unit 1 unavailable",
  closure: "Unit 2 outbound roads blocked",
};
function Comparison({ frames }) {
  const a = metrics(frames, "A"),
    b = metrics(frames, "B");
  return (
    <section>
      <h3>Matched dispatch comparison</h3>
      <p>
        First arrival among served calls. Unserved calls have no arrival time.
      </p>
      <table className="comparison">
        <thead>
          <tr>
            <th>Measure</th>
            <th>A · Distance</th>
            <th>B · Road time</th>
          </tr>
        </thead>
        <tbody>
          {labels.map((label, n) => (
            <tr key={label}>
              <td>{label}</td>
              <td>{a[n]}</td>
              <td>{b[n]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
function Response({ result, title }) {
  return (
    <div className="candidate">
      <strong>{title}</strong>
      <p>
        {result.units.length
          ? result.units.map((n) => "SIM-" + n).join(", ")
          : "Unserved"}{" "}
        · {minutes(result.response)}
      </p>
      <p>{result.missing} unfilled</p>
    </div>
  );
}
function Playback({ exercise, fork, busy }) {
  const { frames } = exercise.replay;
  const [index, seek] = useState(0),
    [playing, play] = useState(false),
    [speed, setSpeed] = useState(1);
  const current = frames[index];
  useEffect(() => {
    if (!playing) return;
    if (index === frames.length - 1) {
      play(false);
      return;
    }
    const timer = window.setTimeout(() => seek(index + 1), 1200 / speed);
    return () => window.clearTimeout(timer);
  }, [playing, speed, index, frames.length]);
  const jump = (n) => {
    play(false);
    seek(n);
  };
  const config = exercise.config;
  return (
    <section className="panel playback">
      <div className="eyebrow">
        Exercise #{exercise.id} · Seed {config.seed} · {config.fleet} simulated
        units
      </div>
      <h2>
        Call {index + 1} of {frames.length} · T+{current.minute} min
      </h2>
      <p>
        {disruptions[config.disruption]}
        {config.disruption !== "none" &&
          " · Calls " +
            (config.start + 1) +
            " to " +
            Math.min(frames.length, config.start + config.length)}
      </p>
      <input
        aria-label="Call position"
        type="range"
        min="0"
        max={frames.length - 1}
        value={index}
        onChange={(e) => jump(Number(e.target.value))}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => {
            if (index === frames.length - 1) seek(0);
            play(!playing);
          }}
        >
          {playing ? "Pause" : "Play"}
        </Button>
        <Button
          variant="outline"
          disabled={index === frames.length - 1}
          onClick={() => jump(index + 1)}
        >
          Step
        </Button>
        <Button variant="outline" onClick={() => jump(0)}>
          Restart
        </Button>
        <Button variant="outline" onClick={() => jump(frames.length - 1)}>
          Show final results
        </Button>
        <select
          aria-label="Playback speed"
          style={{ width: "auto" }}
          value={speed}
          onChange={(e) => setSpeed(Number(e.target.value))}
        >
          {[1, 2, 5, 10].map((n) => (
            <option key={n} value={n}>
              {n}×
            </option>
          ))}
        </select>
      </div>
      <div className="split">
        <div>
          <div className="eyebrow">
            {current.A.disrupted ? "Disruption active" : "Synthetic call"}
          </div>
          <h3>
            {current.category} · {current.landmark}
          </h3>
          <p>
            {current.casualties} affected · {current.service} min service
          </p>
          <Response result={current.A} title="A · Nearest straight-line unit" />
          <Response result={current.B} title="B · Shortest road time" />
          <label>
            Branch from this call
            <select
              disabled={busy}
              value=""
              onChange={(e) => {
                play(false);
                fork({
                  ...config,
                  source: exercise.id,
                  start: index,
                  length: frames.length - index,
                  disruption: e.target.value,
                });
              }}
            >
              <option disabled value="">
                Choose a disruption
              </option>
              {Object.entries(disruptions).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <p>
            Creates a new replay with the same calls and roads. The original
            stays saved.
          </p>
        </div>
        <Comparison frames={frames.slice(0, index + 1)} />
      </div>
    </section>
  );
}
export function Exercises() {
  const [rows, list] = useState([]),
    [exercise, show] = useState(null),
    [busy, lock] = useState(false),
    [error, warn] = useState("");
  useEffect(() => {
    api("/exercises")
      .then(list)
      .catch((e) => warn(e.message));
  }, []);
  async function load(config) {
    lock(true);
    warn("");
    try {
      const result =
        typeof config === "number"
          ? await api("/exercises/" + config)
          : await api("/exercises", config);
      show(result);
      list(await api("/exercises"));
    } catch (e) {
      warn(e.message);
    } finally {
      lock(false);
    }
  }
  return (
    <details className="panel lab">
      <summary>Simulation lab · Replay and analytics</summary>
      <p>
        Isolated fictional fleet. Comparing policies never dispatches an
        operational unit.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = Object.fromEntries(new FormData(e.currentTarget));
          load({
            seed: +data.seed,
            count: +data.count,
            fleet: +data.fleet,
            disruption: "none",
            start: 0,
            length: +data.count,
          });
        }}
      >
        <div className="fields">
          {[
            ["seed", "Seed", 42, 0, 2147483647],
            ["count", "Calls", 30, 2, 500],
            ["fleet", "Units", 4, 2, 4],
          ].map(([key, title, value, min, max]) => (
            <label key={key}>
              {title}
              <input
                type="number"
                name={key}
                min={min}
                max={max}
                required
                defaultValue={value}
              />
            </label>
          ))}
        </div>
        <Button disabled={busy}>Generate scenario</Button>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <label>
        Saved exercises
        <select
          disabled={busy}
          value={exercise?.id || ""}
          onChange={(e) => load(+e.target.value)}
        >
          <option disabled value="">
            Select a replay
          </option>
          {rows.map((r) => (
            <option key={r.id} value={r.id}>
              #{r.id} · Seed {r.config.seed} · {r.config.count} calls ·{" "}
              {disruptions[r.config.disruption]}
            </option>
          ))}
        </select>
      </label>
      {exercise && (
        <Playback
          key={exercise.id}
          exercise={exercise}
          fork={load}
          busy={busy}
        />
      )}
    </details>
  );
}
