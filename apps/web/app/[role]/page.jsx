import { notFound } from "next/navigation";
import { roles } from "../../../../packages/contracts";
import Workspace from "@/components/workspace";
export default async function Page({ params }) {
  const { role } = await params;
  if (role !== "login" && !Object.hasOwn(roles, role)) notFound();
  return <Workspace role={role} />;
}
