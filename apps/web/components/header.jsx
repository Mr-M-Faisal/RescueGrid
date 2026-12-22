"use client";
import { Moon, Sun, Download, ArrowUpRight, Activity } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "./ui/button";
import { usePathname } from "next/navigation";
export default function Header() {
  const pathname = usePathname();
  const [install, set] = useState(null);
  useEffect(() => {
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js");
    const listen = (e) => {
      e.preventDefault();
      set(e);
    };
    window.addEventListener("beforeinstallprompt", listen);
    return () => window.removeEventListener("beforeinstallprompt", listen);
  }, []);
  function toggle() {
    const el = document.documentElement;
    localStorage.theme = el.dataset.theme =
      el.dataset.theme === "dark" ? "light" : "dark";
  }
  return (
    <header>
      <nav className="wrap flex items-center justify-between">
        <a href="/" className="brand">
          <i>
            <Activity size={25} strokeWidth={3} />
          </i>
          Rescue<span>Grid</span>
        </a>
        <div className="links">
          <a href="/#workflow">How it works</a>
          <a href="/#roles">Dashboards</a>
        </div>
        <div className="flex gap-2 items-center">
          {install && (
            <button
              title="Install app"
              onClick={async () => {
                await install.prompt();
                set(null);
              }}
            >
              <Download size={19} />
            </button>
          )}
          <button title="Switch theme" onClick={toggle}>
            <Sun className="sun" size={20} />
            <Moon className="moon" size={20} />
          </button>
          {pathname === "/" && (
            <Button asChild>
              <a href="/login">
                Sign in <ArrowUpRight size={17} />
              </a>
            </Button>
          )}
        </div>
      </nav>
    </header>
  );
}
