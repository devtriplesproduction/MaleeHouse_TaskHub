import { RecurringTasksClient } from "@/components/recurring/recurring-tasks-client";
import { requireSessionUser } from "@/lib/auth/server";
import { canAssignTasks } from "@/lib/auth/session";
import { getRecurringTasksData } from "@/lib/db/queries";

export default async function RecurringTasksPage() {
  const session = await requireSessionUser();
  const data = await getRecurringTasksData(session);

  return (
    <RecurringTasksClient
      departments={data.departments}
      recurringTasks={data.recurringTasks}
      users={data.users}
      employees={data.employees}
      canAssign={canAssignTasks(session, data.settings)}
    />
  );
}
