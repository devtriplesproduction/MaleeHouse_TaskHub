import { CalendarClient } from "@/components/dashboard/calendar-client";
import { requireSessionUser } from "@/lib/auth/server";
import { getCalendarData } from "@/lib/db/queries";

export default async function CalendarPage() {
  const session = await requireSessionUser();
  const data = await getCalendarData(session);

  return (
    <CalendarClient
      visibleDepartments={data.visibleDepartments}
      events={data.events}
      tasks={data.tasks}
      categories={data.categories}
      subtasks={data.subtasks}
      notes={data.notes}
      history={data.history}
      meetings={data.meetings}
      users={data.users}
    />
  );
}
