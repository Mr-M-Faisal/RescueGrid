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
import { roles } from "../../../packages/contracts";
import City from "@/components/map";
import { Button } from "@/components/ui/button";
export default function Home() {
  return (
    <main className="wrap">
      <section className="hero">
        <div>
          <div className="eyebrow">
            <Radio size={17} /> Faisalabad • Academic simulation
          </div>
          <h1>
            Emergency
            <br />
            response,
            <br />
            <em>connected.</em>
          </h1>
          <p>
            Follow a test incident from the first report to ambulance dispatch
            and hospital handover, all in one place.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <a href="/report">
                Report as guest <ArrowRight size={18} />
              </a>
            </Button>
            <Button asChild variant="outline">
              <a href="#roles">Explore roles</a>
            </Button>
          </div>
        </div>
        <City />
      </section>
      <section id="roles">
        <div className="eyebrow">Role dashboards</div>
        <h2>Choose your workspace</h2>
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
                <h3>{name}</h3>
                <p>
                  {
                    [
                      "Report and track incidents",
                      "Review reports and assign units",
                      "Acknowledge assigned missions",
                      "Request referrals and record handovers",
                      "Manage capacity and receive referrals",
                      "Review operational history",
                    ][i]
                  }
                </p>
              </a>
            );
          })}
        </div>
      </section>
      <section id="workflow">
        <div className="eyebrow">How it works</div>
        <h2>Follow a simulated mission</h2>
        <p>
          Publish hospital capacity and start a driver shift. Report an
          incident, verify it in dispatch and assign a fresh unit. The driver
          and paramedic can then coordinate a referral and handover with the
          hospital.
        </p>
      </section>
    </main>
  );
}
