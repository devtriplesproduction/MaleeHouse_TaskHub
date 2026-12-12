import dayjs from "dayjs";
import { canAccessDepartment, type SessionPayload } from "@/lib/auth/session";
import { readCollection, readSettings } from "@/lib/db/json-db";
import {
  sortRecurringTasks,
  withComputedRecurringMeta,
} from "@/lib/utils/recurring-helpers";
import {
  buildFinancialYear,
  getCurrentFinancialYearStartYear,
  groupTasksByFinancialYearMonth,
  withComputedTaskMeta,
} from "@/lib/utils/task-helpers";
import type {
  ActionItem,
  Category,
  Company,
  Department,
  Employee,
  Lead,
  LeadActivity,
  Meeting,
  RecurringTask,
  SafeUser,
  Subtask,
  Task,
  TaskHistory,
  TaskNote,
  User,
} from "@/types/domain";

export function toSafeUser(user: User): SafeUser {
  const { passwordHash: _, ...safe } = user;
  void _;
  return safe;
}

export async function getVisibleDepartments(session: SessionPayload) {
  const [departments, settings] = await Promise.all([
    readCollection<Department>("departments"),
    readSettings(),
  ]);

  return departments
    .filter((d) => d.isActive !== false)
    .filter((d) => canAccessDepartment(session, d.id, settings))
    .sort((a, b) => a.order - b.order);
}

export async function getCompanyDashboardData(
  session: SessionPayload,
  fyStartYearParam?: number,
  departmentFilterId?: string,
  companyFilterId?: string
) {
  const [departments, categories, tasks, users, employees, companies, meetings, leads, settings] =
    await Promise.all([
      readCollection<Department>("departments"),
      readCollection<Category>("categories"),
      readCollection<Task>("tasks"),
      readCollection<User>("users"),
      readCollection<Employee>("employees"),
      readCollection<Company>("companies"),
      readCollection<Meeting>("meetings"),
      readCollection<Lead>("leads"),
      readSettings(),
    ]);

  const visibleDepartments = departments
    .filter((d) => d.isActive !== false)
    .filter((d) => canAccessDepartment(session, d.id, settings))
    .sort((a, b) => a.order - b.order);

  const visibleDeptIds = new Set(visibleDepartments.map((d) => d.id));
  const fyStartYear =
    fyStartYearParam ??
    getCurrentFinancialYearStartYear(settings.financialYearStartMonth);
  const fyRange = buildFinancialYear(
    fyStartYear,
    settings.financialYearStartMonth
  );

  const companyCategoryIds =
    companyFilterId && companyFilterId !== "all"
      ? new Set(
          categories
            .filter((c) => c.companyId === companyFilterId)
            .map((c) => c.id)
        )
      : null;

  const activeTasks = tasks
    .filter((t) => t.isActive !== false && visibleDeptIds.has(t.departmentId))
    .filter((t) =>
      departmentFilterId && departmentFilterId !== "all"
        ? t.departmentId === departmentFilterId
        : true
    )
    .filter((t) => {
      if (!companyFilterId || companyFilterId === "all") return true;
      return (
        t.companyId === companyFilterId ||
        (Boolean(t.categoryId) && Boolean(companyCategoryIds?.has(t.categoryId)))
      );
    })
    .filter((t) => {
      const anchor = (t.dueDate || t.createdAt).slice(0, 10);
      return anchor >= fyRange.startDate && anchor <= fyRange.endDate;
    });

  const computedTasks = activeTasks.map((t) => withComputedTaskMeta(t));

  const summary = {
    total: computedTasks.length,
    pending: computedTasks.filter((t) => t.status === "pending").length,
    inProgress: computedTasks.filter((t) => t.status === "in_progress").length,
    completed: computedTasks.filter((t) => t.status === "completed").length,
    onHold: computedTasks.filter((t) => t.status === "on_hold").length,
    overdue: computedTasks.filter((t) => t.isOverdue).length,
  };

  const monthlyTrends = groupTasksByFinancialYearMonth(
    activeTasks,
    fyStartYear,
    settings.financialYearStartMonth
  );

  const deptMap = new Map(departments.map((d) => [d.id, d]));
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const userMap = new Map(users.map((u) => [u.id, toSafeUser(u)]));

  const enrichTask = (t: (typeof computedTasks)[number]) => ({
    ...t,
    departmentName: deptMap.get(t.departmentId)?.name ?? "Unknown",
    departmentColor: deptMap.get(t.departmentId)?.accentColor ?? "#2563EB",
    categoryName: catMap.get(t.categoryId)?.name ?? "General",
    assigneeName: t.assigneeId
      ? userMap.get(t.assigneeId)?.name ?? "Unassigned"
      : "Unassigned",
  });

  const enrichedTasks = computedTasks.map(enrichTask);

  const upcomingTasks = enrichedTasks
    .filter((t) => t.status !== "completed" && Boolean(t.dueDate))
    .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""))
    .slice(0, 6);

  const departmentStats = visibleDepartments.map((dept) => {
    const deptTasks = computedTasks.filter((t) => t.departmentId === dept.id);
    return {
      department: dept,
      total: deptTasks.length,
      pending: deptTasks.filter((t) => t.status === "pending").length,
      inProgress: deptTasks.filter((t) => t.status === "in_progress").length,
      completed: deptTasks.filter((t) => t.status === "completed").length,
      onHold: deptTasks.filter((t) => t.status === "on_hold").length,
      overdue: deptTasks.filter((t) => t.isOverdue).length,
      monthlyTrends: groupTasksByFinancialYearMonth(
        deptTasks,
        fyStartYear,
        settings.financialYearStartMonth
      ),
    };
  });

  const selectedDept =
    departmentFilterId && departmentFilterId !== "all"
      ? visibleDepartments.find((d) => d.id === departmentFilterId) ?? null
      : null;

  const todayKey = dayjs().format("YYYY-MM-DD");
  const marketingDept = visibleDepartments.find((d) => d.slug === "marketing");
  const showMarketingLeads =
    Boolean(marketingDept) &&
    (!selectedDept || selectedDept.slug === "marketing");

  const marketingLeads =
    showMarketingLeads && marketingDept
      ? (() => {
          const deptLeads = leads
            .filter(
              (l) => l.departmentId === marketingDept.id && l.isActive !== false
            )
            .filter((l) =>
              companyFilterId && companyFilterId !== "all"
                ? l.companyId === companyFilterId
                : true
            )
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

          return {
            total: deptLeads.length,
            newLeads: deptLeads.filter((l) => l.status === "lead_created").length,
            followUp: deptLeads.filter(
              (l) => l.status === "requirement_gathering"
            ).length,
            followUpsToday: deptLeads.filter(
              (l) =>
                l.followUpDate &&
                dayjs(l.followUpDate).format("YYYY-MM-DD") === todayKey
            ).length,
            sentToAccount: deptLeads.filter(
              (l) => l.status === "payment_pending"
            ).length,
            won: deptLeads.filter((l) => l.status === "won").length,
            lost: deptLeads.filter((l) => l.status === "lost").length,
            recentLeads: deptLeads.slice(0, 5),
          };
        })()
      : null;

  return {
    settings,
    fyStartYear,
    fyRange,
    visibleDepartments,
    categories: categories.filter((c) => c.isActive !== false),
    users: users.filter((u) => u.isActive !== false).map(toSafeUser),
    employees: employees
      .filter((e) => e.isActive !== false)
      .sort((a, b) => a.name.localeCompare(b.name)),
    companies: companies
      .filter((c) => c.isActive !== false)
      .sort((a, b) => a.name.localeCompare(b.name)),
    summary,
    monthlyTrends,
    tasks: enrichedTasks,
    upcomingTasks,
    departmentStats,
    marketingLeads,
    recentMeetingsCount: meetings.filter(
      (m) => m.isActive !== false && visibleDeptIds.has(m.departmentId)
    ).length,
  };
}

export async function getDepartmentWorkspaceData(
  slug: string,
  session: SessionPayload,
  fyStartYearParam?: number
) {
  const [departments, categories, tasks, users, employees, companies, meetings, actionItems, subtasks, notes, history, leads, settings] =
    await Promise.all([
      readCollection<Department>("departments"),
      readCollection<Category>("categories"),
      readCollection<Task>("tasks"),
      readCollection<User>("users"),
      readCollection<Employee>("employees"),
      readCollection<Company>("companies"),
      readCollection<Meeting>("meetings"),
      readCollection<ActionItem>("action_items"),
      readCollection<Subtask>("subtasks"),
      readCollection<TaskNote>("task_notes"),
      readCollection<TaskHistory>("task_history"),
      readCollection<Lead>("leads"),
      readSettings(),
    ]);

  const department = departments.find(
    (d) => d.slug === slug && d.isActive !== false
  );
  if (!department) return null;
  if (!canAccessDepartment(session, department.id, settings)) {
    return { forbidden: true as const };
  }

  const fyStartYear =
    fyStartYearParam ??
    getCurrentFinancialYearStartYear(settings.financialYearStartMonth);

  const allDeptCategories = categories.filter(
    (c) => c.departmentId === department.id
  );
  const deptCategories = allDeptCategories.filter((c) => c.isActive !== false);
  const deptTasks = tasks
    .filter((t) => t.departmentId === department.id && t.isActive !== false)
    .map((t) => withComputedTaskMeta(t))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const deptMeetings = meetings
    .filter((m) => m.departmentId === department.id && m.isActive !== false)
    .sort((a, b) => b.date.localeCompare(a.date));

  const deptActionItems = actionItems.filter(
    (ai) => ai.departmentId === department.id && ai.isActive !== false
  );

  const monthlyTrends = groupTasksByFinancialYearMonth(
    deptTasks,
    fyStartYear,
    settings.financialYearStartMonth
  );

  const summary = {
    total: deptTasks.length,
    pending: deptTasks.filter((t) => t.status === "pending").length,
    inProgress: deptTasks.filter((t) => t.status === "in_progress").length,
    completed: deptTasks.filter((t) => t.status === "completed").length,
    onHold: deptTasks.filter((t) => t.status === "on_hold").length,
    overdue: deptTasks.filter((t) => t.isOverdue).length,
  };

  // Project-wise progress view for Project Management (Section 4.4)
  const projectMap = new Map<
    string,
    { projectName: string; total: number; completed: number; inProgress: number; overdue: number }
  >();
  for (const t of deptTasks) {
    if (!t.projectName) continue;
    const entry = projectMap.get(t.projectName) ?? {
      projectName: t.projectName,
      total: 0,
      completed: 0,
      inProgress: 0,
      overdue: 0,
    };
    entry.total += 1;
    if (t.status === "completed") entry.completed += 1;
    if (t.status === "in_progress") entry.inProgress += 1;
    if (t.isOverdue) entry.overdue += 1;
    projectMap.set(t.projectName, entry);
  }

  return {
    forbidden: false as const,
    department,
    categories: deptCategories,
    allCategories: allDeptCategories,
    tasks: deptTasks,
    meetings: deptMeetings,
    leadsCount: leads.filter(
      (l) => l.departmentId === department.id && l.isActive !== false
    ).length,
    actionItems: deptActionItems,
    subtasks: subtasks.filter((s) => s.isActive !== false),
    notes: notes.filter((n) => n.isActive !== false),
    history,
    users: users.filter((u) => u.isActive !== false).map(toSafeUser),
    employees: employees
      .filter((e) => e.isActive !== false)
      .sort((a, b) => a.name.localeCompare(b.name)),
    companies: companies
      .filter((c) => c.isActive !== false)
      .sort((a, b) => a.name.localeCompare(b.name)),
    summary,
    monthlyTrends,
    projectProgress: Array.from(projectMap.values()),
    settings,
    fyStartYear,
  };
}

export async function getCategoryWorkspaceData(
  slug: string,
  categoryId: string,
  session: SessionPayload
) {
  const workspace = await getDepartmentWorkspaceData(slug, session);
  if (!workspace || workspace.forbidden) return workspace;

  const category = workspace.allCategories.find((c) => c.id === categoryId);
  if (!category) return null;

  const categoryTasks = workspace.tasks.filter(
    (t) => t.categoryId === category.id
  );

  const summary = {
    total: categoryTasks.length,
    pending: categoryTasks.filter((t) => t.status === "pending").length,
    inProgress: categoryTasks.filter((t) => t.status === "in_progress").length,
    completed: categoryTasks.filter((t) => t.status === "completed").length,
    onHold: categoryTasks.filter((t) => t.status === "on_hold").length,
    overdue: categoryTasks.filter((t) => t.isOverdue).length,
  };

  return {
    ...workspace,
    category,
    tasks: categoryTasks,
    summary,
  };
}

export async function getReportsData(
  session: SessionPayload,
  options: {
    fyStartYear?: number;
    departmentId?: string;
    fromDate?: string;
    toDate?: string;
  }
) {
  const [departments, categories, tasks, users, settings] = await Promise.all([
    readCollection<Department>("departments"),
    readCollection<Category>("categories"),
    readCollection<Task>("tasks"),
    readCollection<User>("users"),
    readSettings(),
  ]);

  const visibleDepartments = departments
    .filter((d) => d.isActive !== false)
    .filter((d) => canAccessDepartment(session, d.id, settings))
    .sort((a, b) => a.order - b.order);

  const visibleDeptIds = new Set(visibleDepartments.map((d) => d.id));
  const fyStartYear =
    options.fyStartYear ??
    getCurrentFinancialYearStartYear(settings.financialYearStartMonth);
  const fyRange = buildFinancialYear(
    fyStartYear,
    settings.financialYearStartMonth
  );

  const startBound = options.fromDate || fyRange.startDate;
  const endBound = options.toDate || fyRange.endDate;

  const filteredTasks = tasks
    .filter((t) => t.isActive !== false && visibleDeptIds.has(t.departmentId))
    .filter((t) =>
      options.departmentId && options.departmentId !== "all"
        ? t.departmentId === options.departmentId
        : true
    )
    .filter((t) => {
      const anchor = (t.dueDate || t.createdAt).slice(0, 10);
      return anchor >= startBound && anchor <= endBound;
    })
    .map((t) => withComputedTaskMeta(t));

  const deptMap = new Map(departments.map((d) => [d.id, d]));
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const userMap = new Map(users.map((u) => [u.id, toSafeUser(u)]));

  const enrichedTasks = filteredTasks.map((t) => ({
    ...t,
    departmentName: deptMap.get(t.departmentId)?.name ?? "Unknown",
    categoryName: catMap.get(t.categoryId)?.name ?? "General",
    assigneeName: t.assigneeId
      ? userMap.get(t.assigneeId)?.name ?? "Unassigned"
      : "Unassigned",
  }));

  const departmentSummary = visibleDepartments.map((d) => {
    const dt = enrichedTasks.filter((t) => t.departmentId === d.id);
    return {
      departmentId: d.id,
      departmentName: d.name,
      total: dt.length,
      pending: dt.filter((t) => t.status === "pending").length,
      inProgress: dt.filter((t) => t.status === "in_progress").length,
      completed: dt.filter((t) => t.status === "completed").length,
      onHold: dt.filter((t) => t.status === "on_hold").length,
      overdue: dt.filter((t) => t.isOverdue).length,
    };
  });

  const monthlyComparison = groupTasksByFinancialYearMonth(
    tasks.filter(
      (t) =>
        t.isActive !== false &&
        visibleDeptIds.has(t.departmentId) &&
        (!options.departmentId ||
          options.departmentId === "all" ||
          t.departmentId === options.departmentId)
    ),
    fyStartYear,
    settings.financialYearStartMonth
  );

  const overdueTasks = enrichedTasks.filter((t) => t.isOverdue);
  const upcomingTasks = enrichedTasks
    .filter(
      (t) =>
        !t.isOverdue &&
        t.status !== "completed" &&
        t.dueDate &&
        dayjs(t.dueDate).isAfter(dayjs().subtract(1, "day"))
    )
    .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));

  return {
    settings,
    fyStartYear,
    fyRange,
    visibleDepartments,
    enrichedTasks,
    departmentSummary,
    monthlyComparison,
    overdueTasks,
    upcomingTasks,
  };
}

export async function getCalendarData(
  session: SessionPayload,
  departmentId?: string
) {
  const [
    departments,
    categories,
    tasks,
    subtasks,
    notes,
    history,
    meetings,
    users,
    settings,
  ] = await Promise.all([
    readCollection<Department>("departments"),
    readCollection<Category>("categories"),
    readCollection<Task>("tasks"),
    readCollection<Subtask>("subtasks"),
    readCollection<TaskNote>("task_notes"),
    readCollection<TaskHistory>("task_history"),
    readCollection<Meeting>("meetings"),
    readCollection<User>("users"),
    readSettings(),
  ]);

  const visibleDepartments = departments
    .filter((d) => d.isActive !== false)
    .filter((d) => canAccessDepartment(session, d.id, settings))
    .sort((a, b) => a.order - b.order);

  const visibleDeptIds = new Set(visibleDepartments.map((d) => d.id));
  const deptMap = new Map(departments.map((d) => [d.id, d]));

  const filteredTasks = tasks
    .filter((t) => t.isActive !== false && visibleDeptIds.has(t.departmentId))
    .filter((t) =>
      departmentId && departmentId !== "all"
        ? t.departmentId === departmentId
        : true
    )
    .map((t) => withComputedTaskMeta(t));

  const filteredMeetings = meetings
    .filter((m) => m.isActive !== false && visibleDeptIds.has(m.departmentId))
    .filter((m) =>
      departmentId && departmentId !== "all"
        ? m.departmentId === departmentId
        : true
    );

  const events: Array<{
    id: string;
    taskId?: string;
    date: string;
    title: string;
    kind: "due" | "follow_up" | "meeting";
    departmentName: string;
    departmentSlug: string;
    accentColor: string;
    isOverdue?: boolean;
  }> = [];

  for (const t of filteredTasks) {
    const dept = deptMap.get(t.departmentId);
    if (t.dueDate) {
      events.push({
        id: `due-${t.id}`,
        taskId: t.id,
        date: t.dueDate.slice(0, 10),
        title: t.title,
        kind: "due",
        departmentName: dept?.name ?? "Department",
        departmentSlug: dept?.slug ?? "account",
        accentColor: dept?.accentColor ?? "#2563EB",
        isOverdue: t.isOverdue,
      });
    }
    if (t.followUpDate) {
      events.push({
        id: `followup-${t.id}`,
        taskId: t.id,
        date: t.followUpDate.slice(0, 10),
        title: `Follow-up: ${t.title}`,
        kind: "follow_up",
        departmentName: dept?.name ?? "Department",
        departmentSlug: dept?.slug ?? "account",
        accentColor: dept?.accentColor ?? "#2563EB",
      });
    }
  }

  for (const m of filteredMeetings) {
    const dept = deptMap.get(m.departmentId);
    events.push({
      id: `mtg-${m.id}`,
      date: m.date.slice(0, 10),
      title: m.title,
      kind: "meeting",
      departmentName: dept?.name ?? "Department",
      departmentSlug: dept?.slug ?? "account",
      accentColor: dept?.accentColor ?? "#7C3AED",
    });
  }

  return {
    visibleDepartments,
    events,
    tasks: filteredTasks,
    categories: categories.filter((c) => c.isActive !== false),
    subtasks: subtasks.filter((s) => s.isActive !== false),
    notes: notes.filter((n) => n.isActive !== false),
    history,
    meetings: filteredMeetings,
    users: users.filter((u) => u.isActive !== false).map(toSafeUser),
  };
}

export async function getDepartmentLeadsData(
  slug: string,
  session: SessionPayload
) {
  const [departments, leads, activities, companies, settings] = await Promise.all([
    readCollection<Department>("departments"),
    readCollection<Lead>("leads"),
    readCollection<LeadActivity>("lead_activities"),
    readCollection<Company>("companies"),
    readSettings(),
  ]);

  const department = departments.find(
    (d) => d.slug === slug && d.isActive !== false
  );
  if (!department) return null;
  if (!canAccessDepartment(session, department.id, settings)) {
    return { forbidden: true as const };
  }

  const deptLeads = leads
    .filter((l) => l.departmentId === department.id && l.isActive !== false)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const leadIds = new Set(deptLeads.map((l) => l.id));
  const deptActivities = activities
    .filter((a) => leadIds.has(a.leadId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    forbidden: false as const,
    department,
    leads: deptLeads,
    activities: deptActivities,
    companies: companies
      .filter((c) => c.isActive !== false)
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}

export async function getRecurringTasksData(session: SessionPayload) {
  const [departments, recurringTasks, users, employees, settings] =
    await Promise.all([
      getVisibleDepartments(session),
      readCollection<RecurringTask>("recurring_tasks"),
      readCollection<User>("users"),
      readCollection<Employee>("employees"),
      readSettings(),
    ]);

  const visibleDeptIds = new Set(departments.map((d) => d.id));
  const computed = sortRecurringTasks(
    recurringTasks
      .filter(
        (t) => t.isActive !== false && visibleDeptIds.has(t.departmentId)
      )
      .map((t) => withComputedRecurringMeta(t))
  );

  return {
    departments,
    recurringTasks: computed,
    users: users.filter((u) => u.isActive !== false).map(toSafeUser),
    employees: employees.filter((e) => e.isActive !== false),
    settings,
  };
}

export async function getActiveRecurringTasksForPopup(
  session: SessionPayload
) {
  const [departments, recurringTasks] = await Promise.all([
    getVisibleDepartments(session),
    readCollection<RecurringTask>("recurring_tasks"),
  ]);

  const deptMap = new Map(departments.map((d) => [d.id, d]));

  const items = sortRecurringTasks(
    recurringTasks
      .filter(
        (t) =>
          t.isActive !== false &&
          !t.isPaused &&
          deptMap.has(t.departmentId)
      )
      .map((t) => withComputedRecurringMeta(t))
  ).map((t) => ({
    ...t,
    departmentName: deptMap.get(t.departmentId)?.name ?? "Department",
    departmentSlug: deptMap.get(t.departmentId)?.slug ?? "dashboard",
  }));

  return items;
}
