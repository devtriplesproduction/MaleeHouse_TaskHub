import dayjs from "dayjs";
import type {
  RecurrenceFrequency,
  RecurringTask,
  RecurringTaskWithComputed,
  TaskPriority,
  TaskStatus,
} from "@/types/domain";

export const RECURRENCE_FREQUENCY_LABELS: Record<RecurrenceFrequency, string> = {
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
  yearly: "Yearly",
};

export const RECURRENCE_FREQUENCY_ORDER: Record<RecurrenceFrequency, number> = {
  daily: 0,
  weekly: 1,
  monthly: 2,
  yearly: 3,
};

const PRIORITY_RANK: Record<TaskPriority, number> = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
};

/**
 * Returns a deterministic period key for the given recurrence frequency and date.
 * When the key changes (e.g. a new day, week, month, or year), a recurring task
 * automatically rolls over to "pending" for the new period.
 */
export function getCurrentPeriodKey(
  frequency: RecurrenceFrequency,
  referenceDate: Date = new Date()
): string {
  const d = dayjs(referenceDate).startOf("day");
  switch (frequency) {
    case "daily":
      return d.format("YYYY-MM-DD");
    case "weekly": {
      const dayOfWeek = d.day(); // 0 (Sun) .. 6 (Sat)
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const monday = d.add(diffToMonday, "day");
      return `W-${monday.format("YYYY-MM-DD")}`;
    }
    case "monthly":
      return d.format("YYYY-MM");
    case "yearly":
      return d.format("YYYY");
  }
}

export function getPeriodDisplayLabel(
  frequency: RecurrenceFrequency,
  referenceDate: Date = new Date()
): string {
  const d = dayjs(referenceDate).startOf("day");
  switch (frequency) {
    case "daily":
      return `Today (${d.format("DD MMM YYYY")})`;
    case "weekly": {
      const dayOfWeek = d.day();
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const monday = d.add(diffToMonday, "day");
      const sunday = monday.add(6, "day");
      return `This Week (${monday.format("DD MMM")} – ${sunday.format("DD MMM")})`;
    }
    case "monthly":
      return `This Month (${d.format("MMMM YYYY")})`;
    case "yearly":
      return `This Year (${d.format("YYYY")})`;
  }
}

/**
 * Resolves a recurring task's effective status for the current period.
 * If the stored `currentPeriodKey` belongs to an older period, the task's
 * effective status resets to "pending" for the new period.
 */
export function withComputedRecurringMeta(
  task: RecurringTask,
  referenceDate: Date = new Date()
): RecurringTaskWithComputed {
  const activePeriodKey = getCurrentPeriodKey(task.frequency, referenceDate);
  const effectiveStatus: TaskStatus =
    task.currentPeriodKey === activePeriodKey ? task.status : "pending";

  return {
    ...task,
    effectiveStatus,
    activePeriodKey,
    periodLabel: getPeriodDisplayLabel(task.frequency, referenceDate),
  };
}

export function sortRecurringTasks(
  tasks: RecurringTaskWithComputed[]
): RecurringTaskWithComputed[] {
  return [...tasks].sort((a, b) => {
    const freqDiff =
      RECURRENCE_FREQUENCY_ORDER[a.frequency] -
      RECURRENCE_FREQUENCY_ORDER[b.frequency];
    if (freqDiff !== 0) return freqDiff;

    const prioDiff = PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
    if (prioDiff !== 0) return prioDiff;

    return a.title.localeCompare(b.title);
  });
}
