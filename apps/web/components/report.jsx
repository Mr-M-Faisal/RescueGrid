"use client";
import { Eta } from "./allocation";
import { useState, useEffect, useRef } from "react";
import { areas, categories } from "../../../packages/contracts";
import { Button } from "./ui/button";
import Geo, { within } from "./geo";
import { api } from "../lib/api";

export function Report({ refresh }) {
  const guest = !refresh;
  const [point, pin] = useState(areas["Canal Road"]),
    [name, label] = useState("Canal Road"),
    [message, say] = useState(""),
    [busy, lock] = useState(false),
    [link, save] = useState(""),
    [gps, status] = useState("");
  const pending = useRef(null);
  function choose(pos, text) {
    if (pending.current) return;
    pin(pos);
    label(text);
    status("");
  }
  function locate() {
    if (!navigator.geolocation) return status("GPS unavailable. Choose a pin.");
    status("Locating…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const pos = [coords.longitude, coords.latitude];
        if (!within(pos))
          return status(
            "Outside the Faisalabad exercise area. Choose a test pin.",
          );
        choose(pos, "GPS pin");
      },
      () => status("Location unavailable. Choose a pin instead."),
      { timeout: 8000 },
    );
  }
  async function send(e) {
    e.preventDefault();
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
      if (e.status >= 400 && e.status < 500) pending.current = null;
      say("Submission unconfirmed. " + e.message + " Retry here.");
    } finally {
      lock(false);
    }
  }
  return (
    <section className="panel">
      <div className="eyebrow">Faisalabad • Simulation only</div>
      <h2>Report a test incident</h2>
      <p>
        This exercise cannot summon help. Use fictional details. GPS sends the
        selected point to this local server only when you submit.
      </p>
      <p role="status">{message}</p>
      {link ? (
        <div className="receipt">
          <h3>Save your private link</h3>
          <p>Anyone with this link can see the status for 24 hours.</p>
          <input
            aria-label="Private tracking link"
            readOnly
            value={link}
            onFocus={(e) => e.target.select()}
          />
          <Button asChild>
            <a href={link}>Track incident</a>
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
              Tap the map to move the pin. {point[1].toFixed(5)},{" "}
              {point[0].toFixed(5)}
            </p>
            <Button
              disabled={!!pending.current}
              type="button"
              variant="outline"
              onClick={locate}
            >
              Use my GPS
            </Button>{" "}
            <span role="status">{gps}</span>
          </div>
          <fieldset disabled={busy || !!pending.current}>
            <label>
              Test location
              <select
                value={Object.hasOwn(areas, name) ? name : ""}
                onChange={(e) => choose(areas[e.target.value], e.target.value)}
              >
                <option disabled value="">
                  Selected pin
                </option>
                {Object.keys(areas).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Nearby landmark
              <input
                required
                maxLength={80}
                value={name}
                onChange={(e) => label(e.target.value)}
              />
            </label>
            <label>
              Category
              <select name="category">
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              People affected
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
              <Button disabled={busy || !name.trim()}>
                Submit test report
              </Button>
            )}
          </fieldset>
          {pending.current && <Button disabled={busy}>Retry report</Button>}
        </form>
      )}
    </section>
  );
}
export function Tracking() {
  const [data, set] = useState(null),
    [error, warn] = useState("");
  useEffect(() => {
    let active = true;
    async function load() {
      const key = location.hash.slice(1);
      try {
        const result = await api("/guest/track", { key });
        if (active) {
          set(result);
          warn("");
        }
      } catch (e) {
        if (active) {
          set(null);
          warn(e.message);
        }
      }
    }
    load();
    const timer = setInterval(load, 3000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
  return (
    <main className="wrap">
      <section className="panel login">
        <div className="eyebrow">Private tracking • Simulation</div>
        <h2>Incident status</h2>
        <div aria-live="polite">
          {data ? (
            <h3>
              #{data.id} • {data.status}
            </h3>
          ) : (
            error || "Checking…"
          )}
        </div>
        {data && <Eta item={data} />}
        <p>Updates every three seconds. No real help is being dispatched.</p>
      </section>
    </main>
  );
}
