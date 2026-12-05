import dayjs from "dayjs";
import type {
  DisplayTaskStatus,
  Task,
  TaskPriority,
  TaskWithComputed,
} from "@/types/domain";

export function getDaysUntilDue(
  task: Pick<Task, "dueDate" | "status">,
  referenceDate: Date = new Date()
): number | null {
  if (task.status === "completed" || !task.dueDate) {
    return null;
  }
  const due = dayjs(task.dueDate).startOf("day");
  if (!due.isValid()) {
    return null;
  }
  const today = dayjs(referenceDate).startOf("day");
  return due.diff(today, "day");
}

/**
 * Overdue is NEVER stored in JSON. It is computed automatically whenever
 * tasks are read: dueDate has passed (date before today) and status !== "completed".
 */
export function isTaskOverdue(
  task: Pick<Task, "dueDate" | "status">,
  referenceDate: Date = new Date()
): boolean {
  const days = getDaysUntilDue(task, referenceDate);
  return days !== null && days < 0;
}

/**
 * Near-overdue tasks are non-completed tasks due today or within `withinDays` days.
 */
export function isTaskNearOverdue(
  task: Pick<Task, "dueDate" | "status">,
  withinDays: number = 3,
  referenceDate: Date = new Date()
): boolean {
  const days = getDaysUntilDue(task, referenceDate);
  return days !== null && days >= 0 && days <= withinDays;
}

export function getDisplayTaskStatus(
  task: Pick<Task, "dueDate" | "status">,
  referenceDate: Date = new Date()
): DisplayTaskStatus {
  return isTaskOverdue(task, referenceDate) ? "overdue" : task.status;
}

export function withComputedTaskMeta(
  task: Task,
  referenceDate: Date = new Date()
): TaskWithComputed {
  const overdue = isTaskOverdue(task, referenceDate);
  return {
    ...task,
    isOverdue: overdue,
    displayStatus: overdue ? "overdue" : task.status,
  };
}

export interface FinancialYearOption {
  label: string; // e.g. "FY 2026-27"
  startYear: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
}

/**
 * Computes a 12-month financial year window starting at `fyStartMonth` (1-12).
 * For example, fyStartMonth = 4 and startYear = 2026 => 2026-04-01 to 2027-03-31 ("FY 2026-27").
 */
export function buildFinancialYear(
  startYear: number,
  fyStartMonth: number = 4
): FinancialYearOption {
  const monthIdx = Math.max(1, Math.min(12, fyStartMonth)) - 1;
  const start = dayjs(new Date(startYear, monthIdx, 1)).startOf("month");
  const end = start.add(11, "month").endOf("month");
  const endYearShort = String(end.year()).slice(-2);
  const label =
    start.year() === end.year()
      ? `FY ${start.year()}`
      : `FY ${start.year()}-${endYearShort}`;

  return {
    label,
    startYear,
    startDate: start.format("YYYY-MM-DD"),
    endDate: end.format("YYYY-MM-DD"),
  };
}

export function getCurrentFinancialYearStartYear(
  fyStartMonth: number = 4,
  referenceDate: Date = new Date()
): number {
  const ref = dayjs(referenceDate);
  const currentMonth = ref.month() + 1;
  return currentMonth >= fyStartMonth ? ref.year() : ref.year() - 1;
}

export function getAvailableFinancialYears(
  fyStartMonth: number = 4,
  referenceDate: Date = new Date()
): FinancialYearOption[] {
  const currentStart = getCurrentFinancialYearStartYear(
    fyStartMonth,
    referenceDate
  );
  return [
    buildFinancialYear(currentStart - 1, fyStartMonth),
    buildFinancialYear(currentStart, fyStartMonth),
    buildFinancialYear(currentStart + 1, fyStartMonth),
  ];
}

export interface MonthlyTaskSummary {
  monthKey: string; // YYYY-MM
  monthLabel: string; // Apr, May, ...
  pending: number;
  inProgress: number;
  completed: number;
  onHold: number;
  overdue: number;
  created: number;
}

/**
 * Groups tasks across the 12 months of the selected financial year.
 * Tasks are bucketed by dueDate (falling back to createdAt) for status trends,
 * and `created` counts tasks created in each month.
 */
export function groupTasksByFinancialYearMonth(
  tasks: Task[],
  fyStartYear: number,
  fyStartMonth: number = 4,
  referenceDate: Date = new Date()
): MonthlyTaskSummary[] {
  const monthIdx = Math.max(1, Math.min(12, fyStartMonth)) - 1;
  const start = dayjs(new Date(fyStartYear, monthIdx, 1)).startOf("month");

  const buckets: MonthlyTaskSummary[] = Array.from({ length: 12 }, (_, i) => {
    const m = start.add(i, "month");
    return {
      monthKey: m.format("YYYY-MM"),
      monthLabel: m.format("MMM"),
      pending: 0,
      inProgress: 0,
      completed: 0,
      onHold: 0,
      overdue: 0,
      created: 0,
    };
  });

  const bucketMap = new Map(buckets.map((b) => [b.monthKey, b]));

  for (const task of tasks) {
    if (task.isActive === false) continue;

    const createdKey = dayjs(task.createdAt).format("YYYY-MM");
    const createdBucket = bucketMap.get(createdKey);
    if (createdBucket) {
      createdBucket.created += 1;
    }

    const anchorDate = task.dueDate || task.createdAt;
    const anchorKey = dayjs(anchorDate).format("YYYY-MM");
    const bucket = bucketMap.get(anchorKey);
    if (!bucket) continue;

    const overdue = isTaskOverdue(task, referenceDate);
    if (overdue) {
      bucket.overdue += 1;
    }

    switch (task.status) {
      case "pending":
        bucket.pending += 1;
        break;
      case "in_progress":
        bucket.inProgress += 1;
        break;
      case "completed":
        bucket.completed += 1;
        break;
      case "on_hold":
        bucket.onHold += 1;
        break;
    }
  }

  return buckets;
}

const PRIORITY_RANK: Record<TaskPriority, number> = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
};

export interface TaskFilterOptions {
  search?: string;
  categoryId?: string;
  status?: "all" | DisplayTaskStatus;
  priority?: "all" | TaskPriority;
  sortBy?: "updated" | "due" | "priority";
}

/**
 * Filters and sorts tasks consistently across category and department task lists.
 */
export function filterAndSortTasks(
  tasks: TaskWithComputed[],
  {
    search = "",
    categoryId = "all",
    status = "all",
    priority = "all",
    sortBy = "updated",
  }: TaskFilterOptions
): TaskWithComputed[] {
  const q = search.trim().toLowerCase();

  return tasks
    .filter((t) => {
      if (categoryId !== "all" && t.categoryId !== categoryId) {
        return false;
      }
      if (status !== "all" && t.displayStatus !== status) {
        return false;
      }
      if (priority !== "all" && t.priority !== priority) {
        return false;
      }
      if (
        q &&
        !t.title.toLowerCase().includes(q) &&
        !(t.responsiblePerson?.toLowerCase().includes(q) ?? false) &&
        !(t.description?.toLowerCase().includes(q) ?? false) &&
        !(t.projectName?.toLowerCase().includes(q) ?? false)
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      const completedDiff =
        Number(a.status === "completed") - Number(b.status === "completed");
      if (completedDiff !== 0) return completedDiff;
      if (sortBy === "due") {
        return (a.dueDate ?? "9999-12-31").localeCompare(
          b.dueDate ?? "9999-12-31"
        );
      }
      if (sortBy === "priority") {
        return PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}

/**
 * Parses a comma-separated responsiblePerson string (or array) into a
 * deduplicated list of trimmed names, preserving order.
 */
export function parseResponsiblePersons(
  value?: string | string[] | null
): string[] {
  if (!value) return [];
  const raw = Array.isArray(value) ? value : value.split(",");
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

/**
 * Formats a list of responsible person names into a comma-separated string.
 */
export function formatResponsiblePersons(values: string[]): string {
  return parseResponsiblePersons(values).join(", ");
}
