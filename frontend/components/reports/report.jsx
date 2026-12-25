"use client";
import { useTranslate } from "@/context/locale";

import { Eta } from "@/components/dashboards/allocation";
import { useState, useEffect, useRef } from "react";
import { Clarification } from "@/components/reports/intake";
import { areas, categories, reviewOnly } from "../../../shared/contracts";
import { Button } from "@/components/ui/button";
import Geo, { within } from "@/components/maps/geo";
import { api } from "@/services/api";

export function Report({ refresh }) {
  const tr = useTranslate();

  const guest = !refresh;
  const [point, pin] = useState(areas["Canal Road"]),
    [name, label] = useState("Canal Road"),
    [message, say] = useState(""),
    [busy, lock] = useState(false),
    [link, save] = useState(""),
    [gps, status] = useState("");
  const pending = useRef(null);
  const request = useRef(0);
  const [candidate, preview] = useState(null);
  const preset =
    Object.keys(areas).find(
      (k) => areas[k][0] === point[0] && areas[k][1] === point[1],
    ) || "";
  function cancelGPS() {
    request.current++;
    preview(null);
    status("");
  }
  function choose(pos, text) {
    if (pending.current) return;
    cancelGPS();
    pin(pos);
    label(text);
    status("");
  }
  function locate() {
    if (!navigator.geolocation) return status("GPS unavailable. Choose a pin.");
    cancelGPS();
    const version = request.current;
    status("Locating…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (version !== request.current || pending.current) return;
        const pos = [coords.longitude, coords.latitude];
        if (!within(pos))
          return status(
            "Outside the Faisalabad exercise area. Choose a test pin.",
          );
        status("");
        preview(pos);
      },
      () => {
        if (version === request.current)
          status("Location unavailable. Choose a pin instead.");
      },
      { timeout: 8000 },
    );
  }
  async function send(e) {
    e.preventDefault();
    if (candidate || gps === "Locating…" || busy) return;
    cancelGPS();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    if (!pending.current)
      pending.current = {
        ...form,
        casualties: Number(form.casualties),
        landmark: name.trim(),
        point,
        requestId: crypto.randomUUID(),
        ...(guest
          ? {
              key: Array.from(crypto.getRandomValues(new Uint8Array(32)), (v) =>
                v.toString(16).padStart(2, "0"),
              ).join(""),
            }
          : {}),
      };
    lock(true);
    say("");
    try {
      const result = await api(
        guest ? "/guest/reports" : "/reports",
        pending.current,
      );
      if (guest) save(location.origin + "/track#" + pending.current.key);
      pending.current = null;
      say("Test report #" + result.id + " saved.");
      await refresh?.();
    } catch (e) {
      if ([400, 413, 422].includes(e.status)) pending.current = null;
      say("Submission unconfirmed. " + e.message + " Retry here.");
    } finally {
      lock(false);
    }
  }
  return (
    <section className="panel">
      <div className="eyebrow">{tr("Faisalabad • Simulation only")}</div>
      <h2>{tr("Report a test incident")}</h2>
      <p>
        {tr(
          "This exercise cannot summon help. Use fictional details. GPS sends the selected point to this local server only when you submit.",
        )}
      </p>
      <p role="status">{tr(message)}</p>
      {link ? (
        <div className="receipt">
          <h3>{tr("Save your private link")}</h3>
          <p>
            {tr(
              "Anyone with the link can view status and answer a landmark request for 24 hours.",
            )}
          </p>
          <input
            aria-label={tr("Private tracking link")}
            readOnly
            dir="ltr"
            value={link}
            onFocus={(e) => e.target.select()}
          />
          <Button asChild>
            <a href={link}>{tr("Track incident")}</a>
          </Button>
        </div>
      ) : (
        <form onSubmit={send} className="split">
          <div>
            <Geo
              focus={point}
              pick={(pos) => choose(pos, "Manual pin")}
              pins={[{ name: "Report", pos: point, kind: "incident" }]}
            />
            <p>
              {tr("Tap the map to move the pin.")} {point[1].toFixed(5)},{" "}
              {point[0].toFixed(5)}
            </p>
            <Button
              disabled={!!pending.current}
              type="button"
              variant="outline"
              onClick={locate}
            >
              {tr("Use my GPS")}
            </Button>{" "}
            <span role="status">{tr(gps)}</span>
            {gps === "Locating…" && (
              <Button type="button" variant="outline" onClick={cancelGPS}>
                {tr("Keep selected pin")}
              </Button>
            )}
            {candidate && (
              <div className="notice" role="status">
                <bdi>
                  {candidate[1].toFixed(5)}, {candidate[0].toFixed(5)}
                </bdi>
                <Button
                  type="button"
                  onClick={() => choose(candidate, "GPS pin")}
                >
                  {tr("Confirm GPS pin")}
                </Button>
                <Button type="button" variant="outline" onClick={cancelGPS}>
                  {tr("Keep selected pin")}
                </Button>
              </div>
            )}
          </div>
          <fieldset disabled={busy || !!pending.current}>
            <label>
              {tr("Test location")}
              <select
                value={preset}
                onChange={(e) => choose(areas[e.target.value], e.target.value)}
              >
                <option disabled value="">
                  {tr("Selected pin")}
                </option>
                {Object.keys(areas).map((c) => (
                  <option value={c} key={c}>
                    {tr(c)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {tr("Nearby landmark")}
              <input
                required
                maxLength={80}
                value={name}
                onChange={(e) => {
                  cancelGPS();
                  label(e.target.value);
                }}
              />
            </label>
            <label>
              {tr("Category")}
              <select name="category">
                {categories.map((c) => (
                  <option value={c} key={c}>
                    {tr(c)}
                    {reviewOnly.includes(c)
                      ? " · " + tr("Review only. No ambulance dispatch.")
                      : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {tr("People affected")}
              <input
                required
                type="number"
                name="casualties"
                min="1"
                max="99"
                defaultValue="1"
              />
            </label>
            {!pending.current && (
              <Button
                disabled={
                  busy || gps === "Locating…" || !!candidate || !name.trim()
                }
              >
                {tr("Submit test report")}
              </Button>
            )}
          </fieldset>
          {pending.current && (
            <Button disabled={busy}>{tr("Retry report")}</Button>
          )}
        </form>
      )}
    </section>
  );
}
export function Tracking() {
  const tr = useTranslate();

  const [data, set] = useState(null),
    [error, warn] = useState("");
  useEffect(() => {
    let timer,
      active = true,
      request;
    function restart() {
      window.clearTimeout(timer);
      request?.abort();
      request = null;
      if (navigator.onLine && !document.hidden) load();
      else if (!navigator.onLine) warn("Updates paused. Data may be outdated.");
    }
    function changeLink() {
      set(null);
      warn("");
      restart();
    }
    async function load() {
      const controller = new window.AbortController();
      request = controller;
      const key = location.hash.slice(1);
      try {
        const result = await api("/guest/track", { key }, controller.signal);
        if (request === controller && active) {
          set(result);
          warn("");
        }
      } catch (e) {
        if (request === controller && active) {
          if ([400, 403, 404].includes(e.status)) {
            set(null);
            warn("Invalid or expired tracking link");
          } else warn("Updates paused. Data may be outdated.");
        }
      } finally {
        if (request === controller && active) {
          request = null;
          timer = window.setTimeout(load, 3000);
        }
      }
    }
    restart();
    window.addEventListener("online", restart);
    window.addEventListener("offline", restart);
    window.addEventListener("hashchange", changeLink);
    document.addEventListener("visibilitychange", restart);
    return () => {
      active = false;
      window.clearTimeout(timer);
      request?.abort();
      window.removeEventListener("online", restart);
      window.removeEventListener("offline", restart);
      window.removeEventListener("hashchange", changeLink);
      document.removeEventListener("visibilitychange", restart);
    };
  }, []);
  return (
    <main className="wrap">
      <section className="panel login">
        <div className="eyebrow">{tr("Private tracking • Simulation")}</div>
        <h2>{tr("Incident status")}</h2>
        <div aria-live="polite">
          {data ? (
            <h3>
              #{data.id} • {tr(data.status)}
            </h3>
          ) : (
            error || "Checking…"
          )}
        </div>
        {data && error && <p role="alert">{tr(error)}</p>}
        {data && !error && <Clarification key={data.id} item={data} />}
        {data && !error && <Eta item={data} />}
        <p>
          {tr("Updates every three seconds. No real help is being dispatched.")}
        </p>
      </section>
    </main>
  );
}
