"use client";
import { useTranslate } from "@/context/locale";
import { Button } from "@/components/ui/button";
import { useState } from "react";
export function Inbox({ data, act, busy, review }) {
  const tr = useTranslate();
  const notices = data.notifications || [];
  const incidents = data.incidents.filter((i) => i.status !== "Closed");
  const issues = incidents.filter((i) => i.issue);
  return (
    <section className="panel dispatchInbox">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3>{tr("Simulation inbox")}</h3>
        <span role="status">
          {tr("Unread")} {notices.length}
          {notices.length === 50 ? "+" : ""}
        </span>
      </div>
      {review &&
        issues.map((i) => (
          <div className="notice" key={i.id}>
            <strong>
              {tr(i.issue)} · {i.vehicle}
            </strong>{" "}
            <Button disabled={busy} onClick={() => review(i.id)}>
              {tr("Review mission")} #{i.id}
            </Button>
          </div>
        ))}
      {notices.length > 0 && (
        <details>
          <summary>{tr("Recent alerts")}</summary>
          <ul>
            {notices.map((n) => (
              <li key={n.id}>
                <div>
                  <strong>{tr(n.kind)}</strong> <bdi>{n.vehicle}</bdi>{" "}
                  {n.incident && "#" + n.incident}
                  <p>
                    <time dateTime={n.created_at}>
                      {new Date(n.created_at).toLocaleString()}
                    </time>
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {review && incidents.some((i) => i.id === n.incident) && (
                    <Button
                      disabled={busy}
                      variant="outline"
                      onClick={() => review(n.incident)}
                    >
                      {tr("Review mission")}
                    </Button>
                  )}
                  <Button
                    disabled={busy}
                    variant="outline"
                    onClick={() => act("/notifications/" + n.id + "/read", {})}
                  >
                    {tr("Mark read")}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
export function Recovery({ item, act, busy, dispatcher = false }) {
  const tr = useTranslate();
  const [reason, type] = useState("");
  if (
    !item.assignment ||
    !["Assigned", "Acknowledged", "En route"].includes(item.status)
  )
    return null;
  const send = (action) =>
    act("/assignments/" + item.assignment + "/" + action, {
      reason: reason.trim(),
    });
  const disabled = busy || reason.trim().length < 4;
  return (
    <div className="missionRecovery">
      {item.issue && (
        <p role="alert">
          <strong>{tr(item.issue)}</strong> ·{" "}
          {item.issue_note || tr("Waiting for dispatcher release")}
        </p>
      )}
      {(dispatcher || !item.issue) && (
        <details>
          <summary>
            {tr(dispatcher ? "Release for reassignment" : "Unable to respond")}
          </summary>
          <p>
            {tr(
              dispatcher
                ? "Release returns this mission to the queue. A breakdown also ends the shift."
                : "The dispatcher must release the mission. Report a breakdown to end this shift on release.",
            )}
          </p>
          <label>
            {tr("Reason for recovery")}
            <input
              value={reason}
              maxLength={160}
              onChange={(e) => type(e.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {dispatcher ? (
              <Button disabled={disabled} onClick={() => send("release")}>
                {tr("Confirm release")} {item.vehicle}
              </Button>
            ) : (
              <>
                {item.status === "Assigned" && (
                  <Button
                    variant="outline"
                    disabled={disabled}
                    onClick={() => send("decline")}
                  >
                    {tr("Decline mission")}
                  </Button>
                )}
                <Button disabled={disabled} onClick={() => send("breakdown")}>
                  {tr("Report breakdown")}
                </Button>
              </>
            )}
          </div>
        </details>
      )}
    </div>
  );
}
