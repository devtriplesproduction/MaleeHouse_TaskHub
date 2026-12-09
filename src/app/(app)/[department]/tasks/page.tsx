import { notFound, redirect } from "next/navigation";
import { DepartmentTasksClient } from "@/components/tasks/department-tasks-client";
import { requireSessionUser } from "@/lib/auth/server";
import { canAssignTasks } from "@/lib/auth/session";
import { getDepartmentWorkspaceData } from "@/lib/db/queries";

export default async function DepartmentTasksPage({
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
    <DepartmentTasksClient
      department={data.department}
      categories={data.categories}
      allCategories={data.allCategories}
      tasks={data.tasks}
      subtasks={data.subtasks}
      notes={data.notes}
      history={data.history}
      meetings={data.meetings}
      users={data.users}
      employees={data.employees}
      canAssign={canAssignTasks(session, data.settings)}
    />
  );
}
