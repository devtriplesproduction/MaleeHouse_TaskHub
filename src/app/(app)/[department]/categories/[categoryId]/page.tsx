import { notFound, redirect } from "next/navigation";
import { CategoryTasksClient } from "@/components/tasks/category-tasks-client";
import { requireSessionUser } from "@/lib/auth/server";
import { getCategoryWorkspaceData } from "@/lib/db/queries";

export default async function CategoryDetailPage({
  params,
}: {
  params: Promise<{ department: string; categoryId: string }>;
}) {
  const session = await requireSessionUser();
  const { department: slug, categoryId } = await params;

  const data = await getCategoryWorkspaceData(slug, categoryId, session);
  if (!data) notFound();
  if (data.forbidden) redirect("/dashboard");

  return (
    <CategoryTasksClient
      department={data.department}
      category={data.category}
      categories={data.categories}
      tasks={data.tasks}
      summary={data.summary}
      subtasks={data.subtasks}
      notes={data.notes}
      history={data.history}
      meetings={data.meetings}
      users={data.users}
      employees={data.employees}
    />
  );
}
