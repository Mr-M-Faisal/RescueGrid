"use client";
import { useState } from "react";
import { roles, serviceAreas } from "../../../shared/contracts";
import { useTranslate } from "@/context/locale";
import { Button } from "@/components/ui/button";
import { api } from "@/services/api";

function Credentials({ staff = false }) {
  const tr = useTranslate();
  return (
    <>
      <label>
        {tr("Fictional alias")}{" "}
        <bdi>{staff ? "@staff.test" : "@citizen.test"}</bdi>
        <input
          name="alias"
          dir="ltr"
          required
          pattern={"[a-zA-Z][a-zA-Z0-9\\-]{2,30}"}
          autoComplete="off"
          maxLength={31}
        />
      </label>
      <small>
        {tr("Use 3–31 letters, digits or hyphens. Start with a letter.")}
      </small>
      <NewPassword />
    </>
  );
}
function NewPassword() {
  const tr = useTranslate();
  return (
    <label>
      {tr("New password (12–128 characters)")}
      <input
        name="next"
        required
        minLength={12}
        maxLength={128}
        type="password"
        autoComplete="new-password"
      />
    </label>
  );
}
export function Signup({ done, cancel }) {
  const tr = useTranslate();
  const [error, warn] = useState(""),
    [busy, lock] = useState(false);
  return (
    <form
      className="panel login"
      onSubmit={async (e) => {
        e.preventDefault();
        lock(true);
        warn("");
        const form = new FormData(e.currentTarget);
        try {
          const result = await api("/register", {
            alias: form.get("alias"),
            password: form.get("next"),
          });
          done(result.email);
        } catch (e) {
          warn(e.message);
          lock(false);
        }
      }}
    >
      <div className="eyebrow">{tr("Local simulation")}</div>
      <h2>{tr("Create citizen account")}</h2>
      <p>
        {tr(
          "Use fictional details and a unique test password. No email is sent.",
        )}
      </p>
      <Credentials />
      <p role="alert">{tr(error)}</p>
      <Button disabled={busy}>{tr("Register citizen")}</Button>
      <Button disabled={busy} type="button" variant="outline" onClick={cancel}>
        {tr("Back to sign in")}
      </Button>
    </form>
  );
}

export function Account({ account }) {
  const tr = useTranslate();
  const [open, toggle] = useState(false),
    [error, warn] = useState(""),
    [busy, lock] = useState(false);
  return (
    <div className="accountBox">
      <p>
        {tr(account.organization_name || "Personal account")}{" "}
        {account.area && " · " + tr(account.area)}
      </p>
      <Button
        variant="outline"
        onClick={() => toggle(!open)}
        aria-expanded={open}
      >
        {tr("Change password")}
      </Button>
      {open && (
        <form
          className="panel"
          onSubmit={async (e) => {
            e.preventDefault();
            lock(true);
            warn("");
            const form = new FormData(e.currentTarget);
            try {
              await api("/account/password", Object.fromEntries(form));
              sessionStorage.removeItem("token");
              location.replace("/login");
            } catch (e) {
              warn(e.message);
              lock(false);
            }
          }}
        >
          <label>
            {tr("Current password")}
            <input
              required
              type="password"
              name="current"
              autoComplete="current-password"
            />
          </label>
          <NewPassword />
          <p role="alert">{tr(error)}</p>
          <Button disabled={busy}>{tr("Save and sign out everywhere")}</Button>
        </form>
      )}
    </div>
  );
}

export function Administration({ data, act, busy }) {
  const tr = useTranslate();
  const [query, search] = useState(""),
    [kind, choose] = useState("hospital"),
    [notice, say] = useState("");
  const { settings, organizations, accounts } = data;
  const matches = accounts.filter((a) =>
    [
      a.email,
      a.organization_name,
      a.role,
      tr(roles[a.role]),
      tr(a.enabled ? "Enabled" : "Suspended"),
    ]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  function submit(action) {
    return async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const fields = Object.fromEntries(new FormData(form));
      const body =
        action === "settings"
          ? {
              signup: !!fields.signup,
              hours: Number(fields.hours),
              revision: settings.revision,
            }
          : action === "staff"
            ? {
                role: kind,
                organization: Number(fields.organization),
                alias: fields.alias,
                password: fields.next,
              }
            : fields;
      say("");
      const result = await act("/management/" + action, body);
      if (result) {
        if (action !== "settings") form.reset();
        say(result.email || tr("Saved"));
      }
    };
  }
  return (
    <section className="panel accessPanel">
      <h2>{tr("Accounts and access")}</h2>
      <p role="status">
        <bdi>{notice}</bdi>
      </p>
      <details>
        <summary>{tr("Create fleet organization")}</summary>
        <form onSubmit={submit("organization")}>
          <label>
            {tr("Fictional organization name")}
            <input name="name" required minLength={3} maxLength={60} />
          </label>
          <label>
            {tr("Service area")}
            <select name="area">
              {serviceAreas.map((k) => (
                <option key={k} value={k}>
                  {tr(k)}
                </option>
              ))}
            </select>
          </label>
          <p>
            {tr(
              "West is below longitude 73.1. East starts at 73.1. This applies to shift starts and new scenes.",
            )}
          </p>
          <Button disabled={busy}>{tr("Add organization")}</Button>
        </form>
      </details>
      <details>
        <summary>{tr("Provision staff")}</summary>
        <form onSubmit={submit("staff")}>
          <p>
            {tr("Use the resource registry below for new crews and hospitals.")}
          </p>
          <label>
            {tr("Staff role")}
            <select value={kind} onChange={(e) => choose(e.target.value)}>
              {["hospital", "dispatcher"].map((k) => (
                <option value={k} key={k}>
                  {tr(roles[k])}
                </option>
              ))}
            </select>
          </label>
          <label>
            {tr("Organization")}
            <select key={kind} required name="organization">
              {organizations
                .filter((o) => (kind === "hospital" ? o.hospital : o.id === 1))
                .map((o) => (
                  <option key={o.id} value={o.id}>
                    {tr(o.name)}
                  </option>
                ))}
            </select>
          </label>
          <Credentials staff />
          <Button disabled={busy}>{tr("Create staff account")}</Button>
        </form>
      </details>
      <details>
        <summary>{tr("Account settings")}</summary>
        <form key={settings.revision} onSubmit={submit("settings")}>
          <label className="serviceChoice">
            <input
              type="checkbox"
              name="signup"
              defaultChecked={settings.signup}
            />
            {tr("Allow citizen signup")}
          </label>
          <label>
            {tr("New session length in hours")}
            <input
              type="number"
              min="1"
              max="24"
              name="hours"
              required
              defaultValue={settings.hours}
            />
          </label>
          <Button disabled={busy}>{tr("Save settings")}</Button>
        </form>
      </details>
      <label>
        {tr("Search accounts, roles or organizations")}
        <input
          type="search"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      <p aria-live="polite">
        {matches.length} / {accounts.length}
      </p>
      <div className="accountList">
        {matches.map((a) => (
          <div key={a.id} className="candidate">
            <strong>
              <bdi>{a.email}</bdi>
            </strong>
            <p>
              {tr(roles[a.role])} ·{" "}
              {tr(a.organization_name || "Personal account")} {tr(a.area)} ·{" "}
              {tr(a.enabled ? "Enabled" : "Suspended")}
            </p>
            {a.role !== "admin" && (
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  say("");
                  act("/management/access", {
                    id: a.id,
                    enabled: !a.enabled,
                    generation: a.generation,
                  });
                }}
              >
                {tr(a.enabled ? "Suspend" : "Restore access")}
              </Button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
