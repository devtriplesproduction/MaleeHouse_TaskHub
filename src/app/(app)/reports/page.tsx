import { ReportsClient } from "@/components/dashboard/reports-client";
import { requireSessionUser } from "@/lib/auth/server";
import { getReportsData } from "@/lib/db/queries";
import { getAvailableFinancialYears } from "@/lib/utils/task-helpers";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{
    fy?: string;
    dept?: string;
    from?: string;
    to?: string;
  }>;
}) {
  const session = await requireSessionUser();
  const params = await searchParams;
  const fyParam = params.fy ? Number(params.fy) : undefined;

  const data = await getReportsData(session, {
    fyStartYear: fyParam,
    departmentId: params.dept ?? "all",
    fromDate: params.from,
    toDate: params.to,
  });

  const fyOptions = getAvailableFinancialYears(
    data.settings.financialYearStartMonth
  );

  return (
    <ReportsClient
      fyStartYear={data.fyStartYear}
      fyOptions={fyOptions}
      selectedDepartmentId={params.dept ?? "all"}
      fromDate={params.from ?? data.fyRange.startDate}
      toDate={params.to ?? data.fyRange.endDate}
      visibleDepartments={data.visibleDepartments}
      enrichedTasks={data.enrichedTasks}
      departmentSummary={data.departmentSummary}
      monthlyComparison={data.monthlyComparison}
      overdueTasks={data.overdueTasks}
      upcomingTasks={data.upcomingTasks}
    />
  );
}
