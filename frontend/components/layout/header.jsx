"use client";
import { useLanguage, useTranslate } from "@/context/locale";

import { Moon, Sun, Download, ArrowUpRight, Activity } from "lucide-react";
import { useEffect, useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { usePathname } from "next/navigation";
export default function Header() {
  const tr = useTranslate();

  const { language, switchLanguage } = useLanguage();
  const manual = useRef(null);
  const [installed, mark] = useState(false),
    [unsupported, fail] = useState(false),
    [offline, update] = useState(false);
  const pathname = usePathname();
  const [waiting, offer] = useState(null);
  const [install, set] = useState(null);
  useEffect(() => {
    if ("serviceWorker" in navigator)
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .then((reg) => {
          const check = () => {
            if (reg.waiting && navigator.serviceWorker.controller)
              offer(reg.waiting);
          };
          check();
          reg.addEventListener("updatefound", () =>
            reg.installing?.addEventListener("statechange", check),
          );
        })
        .catch(() => fail(true));
    else fail(true);
    const complete = () => mark(true);
    if (
      window.matchMedia("(display-mode: standalone)").matches ||
      navigator.standalone
    )
      complete();
    const sync = () => update(!navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    window.addEventListener("appinstalled", complete);
    const listen = (e) => {
      e.preventDefault();
      set(e);
    };
    window.addEventListener("beforeinstallprompt", listen);
    return () => {
      window.removeEventListener("beforeinstallprompt", listen);
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
      window.removeEventListener("appinstalled", complete);
    };
  }, []);
  function toggle() {
    const el = document.documentElement;
    el.dataset.theme = el.dataset.theme === "dark" ? "light" : "dark";
    try {
      localStorage.theme = el.dataset.theme;
    } catch {
      /* In-memory theme */
    }
  }
  return (
    <header>
      <a href="#content" className="skip">
        {tr("Skip to content")}
      </a>
      <dialog ref={manual} aria-labelledby="install-title">
        <h2 id="install-title">{tr("Install RescueGrid")}</h2>
        <p>
          {tr(
            "Open your browser menu and choose Install app or Add to Home Screen. On iPhone, use Share in Safari.",
          )}
        </p>
        <Button onClick={() => manual.current.close()}>{tr("Close")}</Button>
      </dialog>
      <nav className="wrap flex items-center justify-between">
        <a href="/" className="brand" dir="ltr">
          <i>
            <Activity size={25} strokeWidth={3} />
          </i>
          {tr("Rescue")}
          <span>{tr("Grid")}</span>
        </a>
        <div className="links">
          <a href="/#workflow">{tr("How it works")}</a>
          <a href="/#roles">{tr("Dashboards")}</a>
        </div>
        <div className="flex gap-2 items-center">
          <button
            className="language"
            lang={language === "en" ? "ur" : "en"}
            onClick={switchLanguage}
          >
            {language === "en" ? "اردو" : "English"}
          </button>
          {!installed && (
            <button
              title={tr("Install app")}
              onClick={async () => {
                if (!install) return manual.current.showModal();
                try {
                  await install.prompt();
                } catch {
                  manual.current.showModal();
                }
                set(null);
              }}
            >
              <Download size={19} />
            </button>
          )}
          <button title={tr("Switch theme")} onClick={toggle}>
            <Sun className="sun" size={20} />
            <Moon className="moon" size={20} />
          </button>
          {pathname === "/" && (
            <Button asChild>
              <a href="/login">
                {tr("Sign in")} <ArrowUpRight size={17} />
              </a>
            </Button>
          )}
        </div>
      </nav>
      {waiting && (
        <div className="notice" role="status">
          {tr("Update ready. Save your work before reloading.")}{" "}
          <Button
            onClick={() => {
              navigator.serviceWorker.addEventListener(
                "controllerchange",
                () => location.reload(),
                { once: true },
              );
              waiting.postMessage("activate");
            }}
          >
            {tr("Reload app")}
          </Button>
        </div>
      )}
      <div role="status">
        {offline ? (
          <p className="notice">
            {tr("Offline. Keep this tab open. Nothing is sent automatically.")}
          </p>
        ) : unsupported ? (
          <p className="notice">
            {tr("Offline page unavailable in this browser.")}
          </p>
        ) : null}
      </div>
    </header>
  );
}
