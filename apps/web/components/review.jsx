import { Button } from "./ui/button";
export function Reviews({ data, act, busy }) {
  if (!data.length) return null;
  const pending = data.filter((r) => ["pending", "undo"].includes(r.decision));
  return (
    <details className="panel lab">
      <summary>Duplicate review · {pending.length} pending</summary>
      <p>
        Same category, within 150 metres and 10 minutes. Check both accounts
        before linking. Original reports stay intact.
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
              {r.category} · {r.meters} m apart · {Math.abs(r.seconds)} s apart
            </strong>
            <p>
              Original #{r.original} · {r.original_place} · {r.original_count}{" "}
              affected
            </p>
            <p>
              Witness #{r.witness} · {r.witness_place} · {r.witness_count}{" "}
              affected
            </p>
            <div className="flex flex-wrap gap-2">
              {r.decision === "merge" ? (
                <Button
                  disabled={busy}
                  variant="outline"
                  onClick={() => decide("undo")}
                >
                  Undo merge #{r.witness}
                </Button>
              ) : (
                <>
                  <Button disabled={busy} onClick={() => decide("merge")}>
                    Merge #{r.witness} into #{r.original}
                  </Button>
                  {r.decision === "separate" ? (
                    <p>Reviewed separately</p>
                  ) : (
                    <Button
                      disabled={busy}
                      variant="outline"
                      onClick={() => decide("separate")}
                    >
                      Keep separate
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
  const missions = incidents
    .filter((i) => i.root === current.root)
    .sort((a, b) => a.slot - b.slot);
  return (
    <section className="ledger">
      <h3>Incident #{current.root} · Casualty resources</h3>
      <p>
        {current.requested} requested · {current.active} active ·{" "}
        {current.finished} closed
      </p>
      <strong>{current.outstanding} awaiting a unit</strong>
      <div className="slots">
        {missions.map((m) => (
          <button
            key={m.id}
            disabled={m.status === "Closed"}
            aria-pressed={m.id === current.id}
            onClick={() => choose(m.id)}
          >
            <b>
              #{m.id} · Casualty {m.slot}
            </b>{" "}
            · {m.vehicle || "Unassigned"} · {m.status}
            {m.destination &&
              " · " + m.destination + " / " + m.resource + " / " + m.decision}
          </button>
        ))}
      </div>
    </section>
  );
}
