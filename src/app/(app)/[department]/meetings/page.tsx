import { notFound, redirect } from "next/navigation";
import { DepartmentMeetingsClient } from "@/components/meetings/department-meetings-client";
import { requireSessionUser } from "@/lib/auth/server";
import { getDepartmentWorkspaceData } from "@/lib/db/queries";

export default async function DepartmentMeetingsPage({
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
    <DepartmentMeetingsClient
      department={data.department}
      categories={data.categories}
      meetings={data.meetings}
      actionItems={data.actionItems}
      users={data.users}
      employees={data.employees}
      userRole={session.role}
    />
  );
}
