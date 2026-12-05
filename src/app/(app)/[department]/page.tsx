import { notFound, redirect } from "next/navigation";
import { DepartmentDashboardClient } from "@/components/dashboard/department-dashboard-client";
import { requireSessionUser } from "@/lib/auth/server";
import { canAssignTasks } from "@/lib/auth/session";
import { getDepartmentWorkspaceData } from "@/lib/db/queries";

export default async function DepartmentOverviewPage({
  params,
}: {
  params: Promise<{ department: string }>;
}) {
  const session = await requireSessionUser();
  const { department: slug } = await params;

  const data = await getDepartmentWorkspaceData(slug, session);
  if (!data) notFound();
  if (data.forbidden) redirect("/dashboard");

  return (
    <DepartmentDashboardClient
      department={data.department}
      categories={data.categories}
      allCategories={data.allCategories}
      tasks={data.tasks}
      subtasks={data.subtasks}
      notes={data.notes}
      history={data.history}
      meetings={data.meetings}
      leadsCount={data.leadsCount}
      users={data.users}
      employees={data.employees}
      companies={data.companies}
      canAssign={canAssignTasks(session, data.settings)}
      summary={data.summary}
      monthlyTrends={data.monthlyTrends}
      projectProgress={data.projectProgress}
    />
  );
}
