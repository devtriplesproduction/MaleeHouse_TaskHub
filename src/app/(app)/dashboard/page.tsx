import { CompanyDashboardClient } from "@/components/dashboard/company-dashboard-client";
import { requireSessionUser } from "@/lib/auth/server";
import { canAssignTasks } from "@/lib/auth/session";
import { getCompanyDashboardData } from "@/lib/db/queries";
import { getAvailableFinancialYears } from "@/lib/utils/task-helpers";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ fy?: string; dept?: string; company?: string }>;
}) {
  const session = await requireSessionUser();
  const params = await searchParams;
  const fyParam = params.fy ? Number(params.fy) : undefined;
  const deptParam = params.dept ?? "all";
  const companyParam = params.company ?? "all";

  const data = await getCompanyDashboardData(
    session,
    fyParam,
    deptParam,
    companyParam
  );
  const fyOptions = getAvailableFinancialYears(
    data.settings.financialYearStartMonth
  );

  return (
    <CompanyDashboardClient
      fyStartYear={data.fyStartYear}
      fyOptions={fyOptions}
      selectedDepartmentId={deptParam}
      selectedCompanyId={companyParam}
      visibleDepartments={data.visibleDepartments}
      companies={data.companies}
      categories={data.categories}
      users={data.users}
      employees={data.employees}
      canAssign={canAssignTasks(session, data.settings)}
      summary={data.summary}
      monthlyTrends={data.monthlyTrends}
      tasks={data.tasks}
      upcomingTasks={data.upcomingTasks}
      departmentStats={data.departmentStats}
      marketingLeads={data.marketingLeads}
    />
  );
}
