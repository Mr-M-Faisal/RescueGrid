"use client";
import { useState } from "react";
import { areas, reviewOnly } from "../../../shared/contracts";
import { useTranslate } from "@/context/locale";
import { Button } from "@/components/ui/button";
import { api } from "@/services/api";

function Landmark({ title, initial }) {
  const tr = useTranslate();
  return (
    <label>
      {tr(title)}
      <select name="landmark" required defaultValue={initial ?? ""}>
        <option value="" disabled>
          {tr("Choose a landmark")}
        </option>
        {Object.keys(areas).map((place) => (
          <option value={place} key={place}>
            {tr(place)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Clarification({ item, act, busy }) {
  const tr = useTranslate();
  const [state, set] = useState("");
  if (!item.clarification) return null;
  return (
    <form
      className="candidate"
      onSubmit={async (e) => {
        e.preventDefault();
        const landmark = e.currentTarget.landmark.value;
        if (act) return act("/intake/" + item.id + "/answer", { landmark });
        const key = location.hash.slice(1);
        set("Sending…");
        try {
          await api("/guest/answer", { id: item.id, key, landmark });
          set("Reply saved");
        } catch {
          set("Check the tracking link and retry.");
        }
      }}
    >
      <Landmark title="Dispatcher asks which landmark is closest" />
      <Button
        disabled={busy || state === "Sending…" || state === "Reply saved"}
      >
        {tr("Send landmark")}
      </Button>
      <p role="status">{tr(state)}</p>
    </form>
  );
}

export function Intake({ item, act, busy }) {
  const tr = useTranslate();
  const send = (action, body = {}) =>
    act("/intake/" + item.id + "/" + action, body);
  return (
    <div className="candidate">
      {item.answer ? (
        <p>
          <strong>
            {tr("Reporter suggests")} · {tr(item.answer)}
          </strong>
        </p>
      ) : item.clarification ? (
        <p>{tr("Awaiting landmark reply")}</p>
      ) : (
        <Button variant="outline" disabled={busy} onClick={() => send("ask")}>
          {tr("Ask reporter for landmark")}
        </Button>
      )}
      <details>
        <summary>{tr("Correct location")}</summary>
        <form
          key={item.answer + "-" + item.correction}
          onSubmit={(e) => {
            e.preventDefault();
            send("correct", {
              landmark: e.currentTarget.landmark.value,
              previous: item.correction,
            });
          }}
        >
          <Landmark title="Confirmed landmark" initial={item.answer} />
          <Button disabled={busy}>{tr("Apply location correction")}</Button>
        </form>
      </details>
      {reviewOnly.includes(item.category) && (
        <>
          <p>{tr("Review only. No ambulance dispatch.")}</p>
          <Button disabled={busy} onClick={() => send("close")}>
            {tr("Close without dispatch")}
          </Button>
        </>
      )}
    </div>
  );
}

export function Failures({ rows, act, busy, choose }) {
  const tr = useTranslate();
  if (!rows.length) return null;
  return (
    <section className="panel failures">
      <h3>
        {tr("Referral review")} · {rows.length}
      </h3>
      <p>
        {tr(
          "Review with the crew. Only the paramedic can request another destination.",
        )}
      </p>
      {rows.map((r) => (
        <div className="candidate" key={r.id}>
          <strong>
            #{r.incident} · {tr(r.name)} · {tr(r.status)}
          </strong>
          <p>
            {tr(r.resource)} · {new Date(r.occurred_at).toLocaleString()} ·{" "}
            {tr(r.stage)}
          </p>
          {r.reason && <p dir="auto">{r.reason}</p>}
          {r.stage !== "Closed" && (
            <Button
              variant="outline"
              onClick={() => {
                choose(r.incident);
                document.getElementById("queue-title")?.focus();
              }}
            >
              {tr("Open incident")}
            </Button>
          )}
          <Button
            disabled={busy}
            onClick={() => act("/referrals/" + r.id + "/review", {})}
          >
            {tr("Mark reviewed")}
          </Button>
        </div>
      ))}
    </section>
  );
}
