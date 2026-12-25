"use client";
import { useTranslate } from "@/context/locale";
import {
  ArrowRight,
  ArrowUpRight,
  UserRound,
  Ambulance,
  Headset,
  HeartPulse,
  Hospital,
  ShieldCheck,
  Radio,
} from "lucide-react";
import { roles } from "../../shared/contracts";
import City from "@/components/maps/map";
import { Button } from "@/components/ui/button";
export default function Home() {
  const tr = useTranslate();

  return (
    <main className="wrap">
      <section className="hero">
        <div>
          <div className="eyebrow">
            <Radio size={17} /> {tr("Faisalabad • Academic simulation")}
          </div>
          <h1>
            {tr("Emergency")}
            <br />
            {tr("response,")}
            <br />
            <em>{tr("connected.")}</em>
          </h1>
          <p>
            {tr(
              "Follow a test incident from the first report to ambulance dispatch and hospital handover, all in one place.",
            )}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <a href="/report">
                {tr("Report as guest")} <ArrowRight size={18} />
              </a>
            </Button>
            <Button asChild variant="outline">
              <a href="#roles">{tr("Explore roles")}</a>
            </Button>
          </div>
        </div>
        <City />
      </section>
      <section id="roles">
        <div className="eyebrow">{tr("Role dashboards")}</div>
        <h2>{tr("Choose your workspace")}</h2>
        <div className="cards">
          {Object.entries(roles).map(([role, name], i) => {
            const Icon = [
              UserRound,
              Headset,
              Ambulance,
              HeartPulse,
              Hospital,
              ShieldCheck,
            ][i];
            return (
              <a className="panel" key={role} href={"/login?role=" + role}>
                <ArrowUpRight className="float-right" size={18} />
                <Icon />
                <h3>{tr(name)}</h3>
                <p>
                  {tr(
                    [
                      "Report and track incidents",
                      "Review reports and assign units",
                      "Acknowledge assigned missions",
                      "Request referrals and record handovers",
                      "Manage capacity and receive referrals",
                      "Review operational history",
                    ][i],
                  )}
                </p>
              </a>
            );
          })}
        </div>
      </section>
      <section id="workflow">
        <div className="eyebrow">{tr("How it works")}</div>
        <h2>{tr("Follow a simulated mission")}</h2>
        <p>
          {tr(
            "Publish hospital capacity and start a driver shift. Report an incident, verify it in dispatch and assign a fresh unit. The driver and paramedic can then coordinate a referral and handover with the hospital.",
          )}
        </p>
      </section>
    </main>
  );
}
