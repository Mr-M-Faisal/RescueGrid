"use client";
import { useTranslate } from "@/lib/locale";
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
  const tr = useTranslate();

  return trip ? (
    <span>
      {Math.ceil(trip.seconds / 60)} {tr("min ·")}{" "}
      {(trip.meters / 1000).toFixed(1)} {tr("km")}
    </span>
  ) : (
    <span>{tr("ETA unavailable")}</span>
  );
}
export function Eta({ item }) {
  const tr = useTranslate();

  if (item.eta === undefined) return null;
  return (
    <p className="eta">
      {tr(
        item.etaTarget ||
          (item.status === "Transporting" ? "Hospital" : "Scene"),
      )}{" "}
      ·{" "}
      {tr(
        item.eta
          ? Math.ceil(item.eta / 60) + " min by road"
          : "ETA unavailable",
      )}
    </p>
  );
}
export function Options({ verify = false }) {
  const tr = useTranslate();

  return Object.entries(capabilities).map(([group, values]) => (
    <fieldset key={group} className="traits">
      <legend>{tr(group === "skills" ? "Crew skills" : "Equipment")}</legend>
      {values.map((v) => (
        <label key={v}>
          <input
            type="checkbox"
            name={verify ? "needs" : group}
            value={v}
            defaultChecked={!verify && v === "basic"}
          />
          {tr(v)}
        </label>
      ))}
    </fieldset>
  ));
}
export function Choices({ rows, change, busy, preview }) {
  const tr = useTranslate();

  const [reason, set] = useState("");
  if (!rows) return <p>{tr("Checking road times…")}</p>;
  const manual =
    rows.filter((r) => !r.blocked.length).length > 1 || !rows[0]?.trip;
  return (
    <div>
      <h3>{tr("Dispatch options")}</h3>
      <p>
        {tr(
          "Fastest eligible unit by OSRM travel time. No traffic adjustment.",
        )}
      </p>
      {manual && (
        <label>
          {tr("Override or manual reason")}
          <input
            maxLength={160}
            value={reason}
            onChange={(e) => set(e.target.value)}
            placeholder={tr("Required for an alternative")}
          />
        </label>
      )}
      {rows.map((v, index) => {
        const override = index !== 0 || !v.trip;
        return (
          <div key={v.name} className="candidate">
            <strong>
              {tr(v.name)} ·{" "}
              {tr(
                v.blocked.length
                  ? "Excluded"
                  : override
                    ? "Alternative"
                    : "Recommended",
              )}
            </strong>
            <p>
              {tr(v.skills.map(tr).join(", "))} ·{" "}
              {tr(v.equipment.map(tr).join(", "))}
            </p>
            {v.blocked.length ? (
              <p>{tr(v.blocked.map(tr).join(" · "))}</p>
            ) : (
              <>
                <p>
                  <Travel trip={v.trip} />
                </p>
                <p>
                  {tr(
                    v.nearby
                      ? "Another idle unit within 2 km"
                      : "No other idle unit within 2 km",
                  )}
                </p>
                {v.trip && (
                  <button
                    type="button"
                    className="preview"
                    onClick={() => preview(v.name)}
                  >
                    {tr("Show route")}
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
                  {tr(override ? "Override" : "Assign")} {tr(v.name)}
                </Button>
              </>
            )}
          </div>
        );
      })}
      {!rows.length && <p>{tr("Fleet unavailable. Retry after refresh.")}</p>}
    </div>
  );
}
export function Registry({ rows, act, busy, organizations }) {
  const tr = useTranslate();

  const [kind, set] = useState("unit");
  return (
    <section className="panel">
      <div className="eyebrow">{tr("Simulation only")}</div>
      <h2>{tr("Resource registry")}</h2>
      <div className="split">
        <div>
          {rows.map((r) => (
            <div key={r.account} className="candidate">
              <strong>{tr(r.name)}</strong>
              <p>
                {r.account} {r.crew}
              </p>
              <p>
                {tr(
                  [...(r.skills || []), ...(r.equipment || [])]
                    .map(tr)
                    .join(" · "),
                )}
              </p>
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
                    organization: Number(form.get("organization")),
                    skills: form.getAll("skills"),
                    equipment: form.getAll("equipment"),
                  }
                : { kind, name: form.get("name"), base: form.get("base") },
            );
          }}
        >
          <label>
            {tr("Register")}
            <select value={kind} onChange={(e) => set(e.target.value)}>
              <option value="unit">{tr("Ambulance and crew")}</option>
              <option value="hospital">{tr("Hospital")}</option>
            </select>
          </label>
          {kind === "unit" ? (
            <>
              <label>
                {tr("Fleet organization")}
                <select name="organization">
                  {organizations
                    .filter((o) => !o.hospital)
                    .map((o) => (
                      <option key={o.id} value={o.id}>
                        {tr(o.name)} · {tr(o.area)}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                {tr("Unit code")}
                <input
                  required
                  name="code"
                  placeholder={tr("RG-30")}
                  pattern="RG-[0-9]{2,5}"
                />
              </label>
              <Options />
              <p>{tr("Select at least one crew skill.")}</p>
            </>
          ) : (
            <>
              <label>
                {tr("Fictional hospital name")}
                <input required name="name" minLength={3} maxLength={60} />
              </label>
              <label>
                {tr("Location")}
                <select name="base">
                  {Object.keys(areas).map((a) => (
                    <option value={a} key={a}>
                      {tr(a)}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          <Button disabled={busy}>{tr("Register resource")}</Button>
          <p>
            {tr(
              "Sign in with the listed demo address and local demo password. New units start off duty. New hospitals must publish capacity.",
            )}
          </p>
        </form>
      </div>
    </section>
  );
}
