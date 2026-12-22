import { useState, useEffect } from "react";
import { areas, capabilities } from "../../../packages/contracts";
import { api } from "../lib/api";
import { Button } from "./ui/button";

export function usePlan(id, resource, revision) {
  const [result, set] = useState(null);
  const path = id
    ? "/plans/" + id + (resource ? "?resource=" + resource : "")
    : null;
  useEffect(() => {
    if (!path) return;
    let active = true;
    api(path)
      .then((rows) => {
        if (active) set({ path, rows });
      })
      .catch(() => {
        if (active) set({ path, rows: [] });
      });
    return () => {
      active = false;
    };
  }, [path, revision]);
  return path && result?.path === path ? result.rows : null;
}
export function Travel({ trip }) {
  return trip ? (
    <span>
      {Math.ceil(trip.seconds / 60)} min · {(trip.meters / 1000).toFixed(1)} km
    </span>
  ) : (
    <span>ETA unavailable</span>
  );
}
export function Eta({ item }) {
  if (item.eta === undefined) return null;
  return (
    <p className="eta">
      {item.status === "Transporting" ? "Hospital" : "Scene"} ·{" "}
      {item.eta ? Math.ceil(item.eta / 60) + " min by road" : "ETA unavailable"}
    </p>
  );
}
export function Options({ verify = false }) {
  return Object.entries(capabilities).map(([group, values]) => (
    <fieldset key={group} className="traits">
      <legend>{group === "skills" ? "Crew skills" : "Equipment"}</legend>
      {values.map((v) => (
        <label key={v}>
          <input
            type="checkbox"
            name={verify ? "needs" : group}
            value={v}
            defaultChecked={!verify && v === "basic"}
          />
          {v}
        </label>
      ))}
    </fieldset>
  ));
}
export function Choices({ rows, change, busy, preview }) {
  const [reason, set] = useState("");
  if (!rows) return <p>Checking road times…</p>;
  const manual =
    rows.filter((r) => !r.blocked.length).length > 1 || !rows[0]?.trip;
  return (
    <div>
      <h3>Dispatch options</h3>
      <p>Fastest eligible unit by OSRM travel time. No traffic adjustment.</p>
      {manual && (
        <label>
          Override or manual reason
          <input
            maxLength={160}
            value={reason}
            onChange={(e) => set(e.target.value)}
            placeholder="Required for an alternative"
          />
        </label>
      )}
      {rows.map((v, index) => {
        const override = index !== 0 || !v.trip;
        return (
          <div key={v.name} className="candidate">
            <strong>
              {v.name} ·{" "}
              {v.blocked.length
                ? "Excluded"
                : override
                  ? "Alternative"
                  : "Recommended"}
            </strong>
            <p>
              {v.skills.join(", ")} · {v.equipment.join(", ")}
            </p>
            {v.blocked.length ? (
              <p>{v.blocked.join(" · ")}</p>
            ) : (
              <>
                <p>
                  <Travel trip={v.trip} />
                </p>
                <p>
                  {v.nearby
                    ? "Another idle unit within 2 km"
                    : "No other idle unit within 2 km"}
                </p>
                {v.trip && (
                  <button
                    type="button"
                    className="preview"
                    onClick={() => preview(v.name)}
                  >
                    Show route
                  </button>
                )}
                <Button
                  disabled={busy || (override && reason.trim().length < 4)}
                  onClick={() =>
                    change("assign", {
                      vehicle: v.name,
                      reason: override ? reason : undefined,
                    })
                  }
                >
                  {override ? "Override" : "Assign"} {v.name}
                </Button>
              </>
            )}
          </div>
        );
      })}
      {!rows.length && <p>Fleet unavailable. Retry after refresh.</p>}
    </div>
  );
}
export function Registry({ rows, act, busy }) {
  const [kind, set] = useState("unit");
  return (
    <section className="panel">
      <div className="eyebrow">Simulation only</div>
      <h2>Resource registry</h2>
      <div className="split">
        <div>
          {rows.map((r) => (
            <div key={r.account} className="candidate">
              <strong>{r.name}</strong>
              <p>
                {r.account} {r.crew}
              </p>
              <p>{[...(r.skills || []), ...(r.equipment || [])].join(" · ")}</p>
            </div>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            act(
              "/registry",
              kind === "unit"
                ? {
                    kind,
                    code: form.get("code"),
                    skills: form.getAll("skills"),
                    equipment: form.getAll("equipment"),
                  }
                : { kind, name: form.get("name"), base: form.get("base") },
            );
          }}
        >
          <label>
            Register
            <select value={kind} onChange={(e) => set(e.target.value)}>
              <option value="unit">Ambulance and crew</option>
              <option value="hospital">Hospital</option>
            </select>
          </label>
          {kind === "unit" ? (
            <>
              <label>
                Unit code
                <input
                  required
                  name="code"
                  placeholder="RG-30"
                  pattern="RG-[0-9]{2,5}"
                />
              </label>
              <Options />
              <p>Select at least one crew skill.</p>
            </>
          ) : (
            <>
              <label>
                Fictional hospital name
                <input required name="name" minLength={3} maxLength={60} />
              </label>
              <label>
                Location
                <select name="base">
                  {Object.keys(areas).map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </label>
            </>
          )}
          <Button disabled={busy}>Register resource</Button>
          <p>
            Sign in with the listed demo address and local demo password. New
            units start off duty. New hospitals must publish capacity.
          </p>
        </form>
      </div>
    </section>
  );
}
