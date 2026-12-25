"use client";
import { useState, useEffect } from "react";
import { useTranslate } from "@/context/locale";
import { Button } from "@/components/ui/button";
import Geo from "@/components/maps/geo";
import { api } from "@/services/api";

export function Rehearsal() {
  const tr = useTranslate();
  const [data, set] = useState(null),
    [busy, lock] = useState(false),
    [error, warn] = useState("");
  const [branch, choose] = useState(0),
    [index, seek] = useState(0),
    [playing, play] = useState(false);
  const selected = data?.branches[branch],
    frame = selected?.frames[index],
    last = selected?.frames.length - 1;
  useEffect(() => {
    if (!playing) return;
    if (index === last) {
      play(false);
      return;
    }
    const timer = window.setTimeout(() => seek(index + 1), 1800);
    return () => window.clearTimeout(timer);
  }, [playing, index, last]);
  function jump(n) {
    play(false);
    seek(n);
  }
  async function load(e) {
    e.preventDefault();
    const seed = new FormData(e.currentTarget).get("seed");
    lock(true);
    warn("");
    set(null);
    jump(0);
    choose(0);
    try {
      set(await api("/exercises/rehearsal?seed=" + encodeURIComponent(seed)));
    } catch (e) {
      warn(e.message);
    } finally {
      lock(false);
    }
  }
  const seconds = (x) => (x == null ? tr("Unavailable") : x + " " + tr("sec"));
  return (
    <section className="drill">
      <h3>{tr("Two-call rehearsal")}</h3>
      <p>
        {tr(
          "Fictional exercise only. Choose the first crew for Canal Road. The other crew covers a second call near D Ground.",
        )}
      </p>
      <form onSubmit={load} className="flex flex-wrap items-end gap-3">
        <label>
          {tr("Rehearsal seed")}
          <input
            type="number"
            name="seed"
            required
            defaultValue="42"
            min="0"
            max="2147483647"
          />
        </label>
        <Button disabled={busy}>{tr("Compare two calls")}</Button>
      </form>
      {error && <p role="alert">{tr(error)}</p>}
      {data && (
        <>
          <p>
            {tr("Seed")} {data.seed} · {tr("Second call")} +
            {seconds(data.secondAt)}
          </p>
          <div className="drillChoices">
            {data.branches.map((b, i) => (
              <button
                key={b.start}
                aria-pressed={i === branch}
                onClick={() => {
                  choose(i);
                  jump(0);
                }}
              >
                <strong>
                  {tr("Send first")} · {tr(b.start)}
                </strong>
                <span>
                  {tr("Canal Road")} · {seconds(b.first)}
                </span>
                <span>
                  {tr("Second call")} · {seconds(b.second)}
                </span>
                <small>
                  {tr("Backup")} · {tr(b.backup)}
                </small>
              </button>
            ))}
          </div>
          <p>
            {tr(
              "Each wait starts when that call arrives. Times use local road estimates.",
            )}
          </p>
          <Geo
            focus={[73.098, 31.423]}
            line={
              frame.transportProgress !== null
                ? selected.transfer
                : frame.secondProgress !== null && frame.secondProgress < 100
                  ? selected.secondRoute
                  : selected.route
            }
            pins={[
              {
                unit: "SIM-A",
                kind: frame.stale ? "vehicle stale" : "vehicle",
                name: "SIM-A · " + tr(selected.start),
                pos: frame.firstPoint,
              },
              {
                unit: "SIM-B",
                kind: "vehicle",
                name: "SIM-B · " + tr(selected.backup),
                pos: frame.secondPoint,
              },
              {
                kind: "incident",
                name: tr("Collision"),
                pos: selected.route.at(-1),
              },
              ...(frame.secondProgress === null
                ? []
                : [
                    {
                      kind: "incident",
                      name: tr("Second call"),
                      pos: selected.secondRoute.at(-1),
                    },
                  ]),
              {
                kind: "facility",
                name: tr("Hospital"),
                pos: selected.transfer.at(-1),
              },
            ]}
          />
          <div className="candidate">
            <strong aria-live="polite">
              +{seconds(frame.time)} · {tr(frame.event)}
            </strong>
            <p>
              {tr(
                frame.stale
                  ? "Position stale"
                  : frame.online
                    ? "Signal available"
                    : "Signal lost",
              )}{" "}
              · {tr("Free beds")} {frame.beds}
            </p>
            {[
              [
                tr(selected.start) + " → " + tr("Canal Road"),
                frame.firstProgress,
              ],
              [
                tr(selected.backup) + " → " + tr("D Ground"),
                frame.secondProgress,
              ],
              [tr("Hospital transfer"), frame.transportProgress],
            ].map(
              ([title, value]) =>
                value !== null && (
                  <label key={title}>
                    {title} · {value}%<progress max="100" value={value} />
                  </label>
                ),
            )}
            <input
              type="range"
              min="0"
              max={last}
              value={index}
              aria-label={tr("Exercise event")}
              onChange={(e) => jump(+e.target.value)}
            />
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => jump(0)} variant="outline">
                {tr("Restart exercise")}
              </Button>
              <Button disabled={index === last} onClick={() => play(!playing)}>
                {tr(playing ? "Pause events" : "Play events")}
              </Button>
              <Button disabled={index === last} onClick={() => jump(index + 1)}>
                {tr("Next event")}
              </Button>
            </div>
          </div>
          <details>
            <summary>{tr("Isolate standby placement")}</summary>
            <p>
              {tr(
                "Separate frozen example. Four crews, identical joint dispatch and calls at minutes 15 and 17. Only D may relocate.",
              )}
            </p>
            {data.standby.map((r) => (
              <div key={r.policy} className="candidate">
                <strong>
                  {tr(
                    r.policy === "C" ? "C · Fixed sites" : "D · Standby review",
                  )}
                </strong>
                {r.moves.map((m) => (
                  <p key={m.unit}>
                    SIM-{m.unit} · {tr(m.from)} → {tr(m.to)} · {m.meters} m
                  </p>
                ))}
                {r.responses.map((c) => (
                  <p key={c.zone}>
                    {tr(c.zone)} · {c.unit ? "SIM-" + c.unit : tr("Unserved")} ·{" "}
                    {seconds(c.wait)}
                  </p>
                ))}
              </div>
            ))}
          </details>
        </>
      )}
    </section>
  );
}
