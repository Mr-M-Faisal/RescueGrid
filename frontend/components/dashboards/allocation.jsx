"use client";
import { useTranslate } from "@/context/locale";
import { useState, useEffect } from "react";
import { areas, capabilities } from "../../../shared/contracts";
import { api } from "@/services/api";
import { Impact, Tradeoff, useExpired } from "@/components/dashboards/impact";
import { Button } from "@/components/ui/button";

export function usePlan(id, resource, revision) {
  const [result, set] = useState(null);
  // Stop offering a superseded dispatch while its new road comparison loads.
  const [attempt, retry] = useState(0);
  const fleet = resource
    ? JSON.stringify(revision?.map((h) => [h.id, h.revision, h.fresh]))
    : JSON.stringify(
        revision.fleet.map((v) => [
          v.code,
          v.state,
          v.state === "Available" ? v.located_at : null,
        ]),
      );
  const path = id
    ? "/plans/" + id + (resource ? "?resource=" + resource : "?impact=1")
    : null;
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    let timer;
    async function load() {
      try {
        const rows = await api(path, undefined, controller.signal);
        if (!controller.signal.aborted) set({ path, rows, fleet });
      } catch {
        if (controller.signal.aborted) return;
        if (!resource) {
          // Eligibility has its own endpoint without the coverage computation.
          try {
            const rows = await api(
              path.split("?")[0],
              undefined,
              controller.signal,
            );
            if (!controller.signal.aborted)
              set({
                path,
                fleet,
                rows: {
                  rows,
                  manual: true,
                  unavailable:
                    "Road comparison failed. Manual review required.",
                },
              });
            return;
          } catch {
            /* Both reads failed. Keep retry visible. */
          }
        }
        if (!controller.signal.aborted) set({ path, fleet, failed: true });
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(load, 5000);
      }
    }
    load();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [path, fleet, attempt, resource]);
  if (!path || result?.path !== path || result.fleet !== fleet) return null;
  if (result.failed)
    return {
      retry: () => {
        set(null);
        retry((n) => n + 1);
      },
    };
  return result.rows;
}
export function PlanError({ retry }) {
  const tr = useTranslate();
  return (
    <p role="alert">
      {tr("Road comparison failed.")}{" "}
      <Button type="button" onClick={retry}>
        {tr("Retry now")}
      </Button>
    </p>
  );
}
export function Travel({ trip, samePin }) {
  const tr = useTranslate();

  if (samePin)
    return <span>{tr("Same map pin. Verify arrival manually.")}</span>;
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
export function Choices({ plan, change, busy, preview, shown }) {
  const rows = plan?.rows;
  const expired = useExpired(plan?.expires);
  const tr = useTranslate();

  const [reason, set] = useState("");
  if (plan?.retry) return <PlanError retry={plan.retry} />;
  if (!rows) return <p>{tr("Checking road times…")}</p>;
  const manual =
    plan.manual ||
    rows.filter((r) => !r.blocked.length).length > 1 ||
    !rows[0]?.trip;
  return (
    <div>
      <h3>{tr("Dispatch options")}</h3>
      <p>
        {tr(
          "Fastest eligible unit by OSRM travel time. No traffic adjustment.",
        )}
      </p>
      {expired && (
        <p role="alert">{tr("Dispatch plan changed. Review again.")}</p>
      )}
      {!rows.length && <p role="status">{tr("No eligible unit")}</p>}
      {!!rows.length && <Impact plan={plan} shown={shown} preview={preview} />}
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
        const override = plan.manual || index !== 0 || !v.trip;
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
                  <Travel trip={v.trip} samePin={v.samePin} />
                </p>
                <Tradeoff choice={plan.impact?.choices[v.name]} />
                <small>
                  {tr("Position sample")} ·{" "}
                  <time dateTime={v.located_at}>
                    {new Date(v.located_at).toLocaleTimeString()}
                  </time>
                </small>
                <br />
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
                  disabled={
                    busy || expired || (override && reason.trim().length < 4)
                  }
                  onClick={() =>
                    change("assign", {
                      vehicle: v.name,
                      token: plan.token,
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
  const fields = process.env.NEXT_PUBLIC_HOSTED
    ? kind === "unit"
      ? ["driver", "paramedic"]
      : ["hospital"]
    : [];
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
            const passwords = Object.fromEntries(
              fields.map((role) => [role, form.get(role)]),
            );
            for (const role of fields)
              e.currentTarget.elements.namedItem(role).value = "";
            act(
              "/registry",
              kind === "unit"
                ? {
                    kind,
                    code: form.get("code"),
                    passwords,
                    organization: Number(form.get("organization")),
                    skills: form.getAll("skills"),
                    equipment: form.getAll("equipment"),
                  }
                : {
                    kind,
                    passwords,
                    name: form.get("name"),
                    base: form.get("base"),
                  },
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
          {fields.map((role) => (
            <label key={role}>
              {tr(
                {
                  driver: "Driver password",
                  paramedic: "Paramedic password",
                  hospital: "Hospital password",
                }[role],
              )}
              <input
                type="password"
                autoComplete="new-password"
                name={role}
                minLength={12}
                maxLength={128}
                required
              />
            </label>
          ))}
          <Button disabled={busy}>{tr("Register resource")}</Button>
          <p>
            {tr(
              fields.length
                ? "Set separate passwords of at least 12 characters."
                : "Sign in with the listed demo address and local demo password. New units start off duty. New hospitals must publish capacity.",
            )}
          </p>
        </form>
      </div>
    </section>
  );
}
