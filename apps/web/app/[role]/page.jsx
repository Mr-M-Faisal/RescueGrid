import { Report, Tracking } from "@/components/report";
import { notFound } from "next/navigation";
import { roles } from "../../../../packages/contracts";
import Workspace from "@/components/workspace";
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
