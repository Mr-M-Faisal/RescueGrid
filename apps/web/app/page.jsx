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
            and crew acknowledgement, all in one place.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <a href="/login?role=citizen">
                Report a test incident <ArrowRight size={18} />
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
                      "Handover tools planned",
                      "Referral tools planned",
                      "Fleet management planned",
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
        <h2>Try a dispatch in three tabs</h2>
        <p>
          Sign in as a citizen and submit a fictional collision. In another tab,
          sign in as dispatcher to select RG-01. Open the driver dashboard in a
          third tab to acknowledge the mission. Watch the status change in the
          first tab.
        </p>
      </section>
    </main>
  );
}
