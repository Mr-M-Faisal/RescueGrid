import { Report, Tracking } from "@/components/reports/report";
import { notFound } from "next/navigation";
import { roles } from "../../../shared/contracts";
import Workspace from "@/components/layout/workspace";
export default async function Page({ params }) {
  const { role } = await params;
  if (role === "report")
    return (
      <main className="wrap work">
        <Report />
      </main>
    );
  if (role === "track") return <Tracking />;
  if (role !== "login" && !Object.hasOwn(roles, role)) notFound();
  return <Workspace role={role} />;
}
