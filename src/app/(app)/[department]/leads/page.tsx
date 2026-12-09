import { notFound, redirect } from "next/navigation";
import { LeadsDashboardClient } from "@/components/leads/leads-dashboard-client";
import { requireSessionUser } from "@/lib/auth/server";
import { getDepartmentLeadsData } from "@/lib/db/queries";

export default async function DepartmentLeadsPage({
  params,
}: {
  params: Promise<{ department: string }>;
}) {
  const session = await requireSessionUser();
  const { department: slug } = await params;

  if (slug !== "marketing") {
    notFound();
  }

  const data = await getDepartmentLeadsData(slug, session);
  if (!data) notFound();
  if (data.forbidden) redirect("/dashboard");

  return (
    <LeadsDashboardClient
      department={data.department}
      leads={data.leads}
      activities={data.activities}
      companies={data.companies}
    />
  );
}
