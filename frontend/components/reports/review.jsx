"use client";
import { useTranslate } from "@/context/locale";
import { Button } from "@/components/ui/button";
export function Reviews({ data, act, busy }) {
  const tr = useTranslate();

  if (!data.length) return null;
  const pending = data.filter((r) => ["pending", "undo"].includes(r.decision));
  return (
    <details className="panel lab">
      <summary>
        {tr("Duplicate review ·")} {pending.length} {tr("pending")}
      </summary>
      <p>
        {tr(
          "Same category, within 150 metres and 10 minutes. Check both accounts before linking. Original reports stay intact.",
        )}
      </p>
      {data.map((r) => {
        const decide = (decision) =>
          act("/reviews", {
            witness: r.witness,
            original: r.original,
            decision,
          });
        return (
          <section className="candidate" key={r.witness + "-" + r.original}>
            <strong>
              {tr(r.category)} · {tr(r.meters)} {tr("m apart ·")}{" "}
              {Math.abs(r.seconds)} {tr("s apart")}
            </strong>
            <p>
              {tr("Original #")}
              {tr(r.original)} · {tr(r.original_place)} · {tr(r.original_count)}{" "}
              {tr("affected")}
            </p>
            <p>
              {tr("Witness #")}
              {tr(r.witness)} · {tr(r.witness_place)} · {tr(r.witness_count)}{" "}
              {tr("affected")}
            </p>
            <div className="flex flex-wrap gap-2">
              {r.decision === "merge" ? (
                <Button
                  disabled={busy}
                  variant="outline"
                  onClick={() => decide("undo")}
                >
                  {tr("Undo merge #")}
                  {tr(r.witness)}
                </Button>
              ) : (
                <>
                  <Button disabled={busy} onClick={() => decide("merge")}>
                    {tr("Merge #")}
                    {tr(r.witness)} {tr("into #")}
                    {tr(r.original)}
                  </Button>
                  {r.decision === "separate" ? (
                    <p>{tr("Reviewed separately")}</p>
                  ) : (
                    <Button
                      disabled={busy}
                      variant="outline"
                      onClick={() => decide("separate")}
                    >
                      {tr("Keep separate")}
                    </Button>
                  )}
                </>
              )}
            </div>
          </section>
        );
      })}
    </details>
  );
}
export function Ledger({ current, incidents, choose }) {
  const tr = useTranslate();

  const missions = incidents
    .filter((i) => i.root === current.root)
    .sort((a, b) => a.slot - b.slot);
  return (
    <section className="ledger">
      <h3>
        {tr("Incident #")}
        {current.root} {tr("· Casualty resources")}
      </h3>
      <p>
        {current.requested} {tr("requested ·")} {tr(current.active)}{" "}
        {tr("active ·")} {tr(current.finished)} {tr("closed")}
      </p>
      <strong>
        {tr(current.outstanding)} {tr("awaiting a unit")}
      </strong>
      <div className="slots">
        {missions.map((m) => (
          <button
            key={m.id}
            disabled={m.status === "Closed"}
            aria-pressed={m.id === current.id}
            onClick={() => choose(m.id)}
          >
            <b>
              #{m.id} {tr("· Casualty")} {m.slot}
            </b>{" "}
            · {tr(m.vehicle || "Unassigned")} · {tr(m.status)}
            {m.destination && (
              <>
                {" "}
                · {m.destination} / {tr(m.resource)} / {tr(m.decision)}
              </>
            )}
          </button>
        ))}
      </div>
    </section>
  );
}
