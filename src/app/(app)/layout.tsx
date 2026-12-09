import { AppShell, type AlertTaskItem } from "@/components/layout/app-shell";
import { requireSessionUser } from "@/lib/auth/server";
import { readCollection } from "@/lib/db/json-db";
import {
  getActiveRecurringTasksForPopup,
  getVisibleDepartments,
} from "@/lib/db/queries";
import { getDaysUntilDue } from "@/lib/utils/task-helpers";
import type { Task } from "@/types/domain";

const NEAR_OVERDUE_DAYS = 3;

export const dynamic = "force-dynamic";

export default async function ProtectedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireSessionUser();
  const [departments, tasks, recurringTasks] = await Promise.all([
    getVisibleDepartments(session),
    readCollection<Task>("tasks"),
    getActiveRecurringTasksForPopup(session),
  ]);

  const deptById = new Map(departments.map((d) => [d.id, d]));
  const alertTasks: AlertTaskItem[] = [];

  for (const task of tasks) {
    if (task.isActive === false) continue;
    const dept = deptById.get(task.departmentId);
    if (!dept) continue;
    const days = getDaysUntilDue(task);
    if (days === null || days > NEAR_OVERDUE_DAYS) continue;

    alertTasks.push({
      id: task.id,
      title: task.title,
      dueDate: task.dueDate ?? "",
      status: task.status,
      priority: task.priority,
      departmentId: dept.id,
      departmentName: dept.name,
      departmentSlug: dept.slug,
      daysUntilDue: days,
    });
  }

  alertTasks.sort((a, b) => a.daysUntilDue - b.daysUntilDue);

  return (
    <AppShell
      session={session}
      departments={departments}
      alertTasks={alertTasks}
      recurringTasks={recurringTasks}
    >
      {children}
    </AppShell>
  );
}
