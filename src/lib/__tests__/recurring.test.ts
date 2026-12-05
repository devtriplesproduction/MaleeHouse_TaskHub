import { describe, expect, it } from "vitest";
import {
  getCurrentPeriodKey,
  sortRecurringTasks,
  withComputedRecurringMeta,
} from "@/lib/utils/recurring-helpers";
import type { RecurringTask } from "@/types/domain";

function makeRecurringTask(
  overrides: Partial<RecurringTask> = {}
): RecurringTask {
  return {
    id: "rec-1",
    departmentId: "dept-pm",
    title: "Daily Standup",
    frequency: "daily",
    priority: "medium",
    status: "pending",
    currentPeriodKey: "2026-12-05",
    isPaused: false,
    createdById: "user-1",
    isActive: true,
    createdAt: "2026-12-01T09:00:00.000Z",
    updatedAt: "2026-12-05T09:00:00.000Z",
    ...overrides,
  };
}

describe("recurring-helpers", () => {
  it("computes deterministic period keys for daily, weekly, monthly, and yearly", () => {
    const ref = new Date(2026, 11, 5, 10, 0, 0); // Saturday 5 Dec 2026
    expect(getCurrentPeriodKey("daily", ref)).toBe("2026-12-05");
    expect(getCurrentPeriodKey("weekly", ref)).toBe("W-2026-11-30"); // Monday of that week
    expect(getCurrentPeriodKey("monthly", ref)).toBe("2026-12");
    expect(getCurrentPeriodKey("yearly", ref)).toBe("2026");
  });

  it("keeps current status within the same period and resets to pending on rollover", () => {
    const today = new Date(2026, 11, 5, 10, 0, 0);
    const tomorrow = new Date(2026, 11, 6, 9, 0, 0);

    const task = makeRecurringTask({
      frequency: "daily",
      status: "completed",
      currentPeriodKey: "2026-12-05",
    });

    expect(withComputedRecurringMeta(task, today).effectiveStatus).toBe(
      "completed"
    );
    expect(withComputedRecurringMeta(task, tomorrow).effectiveStatus).toBe(
      "pending"
    );
  });

  it("resets weekly, monthly, and yearly tasks when the period changes", () => {
    const dec5 = new Date(2026, 11, 5);
    const dec7 = new Date(2026, 11, 7); // Next week (Monday)
    const jan1 = new Date(2027, 0, 1); // Next month & next year

    const weekly = makeRecurringTask({
      frequency: "weekly",
      status: "in_progress",
      currentPeriodKey: getCurrentPeriodKey("weekly", dec5),
    });
    const monthly = makeRecurringTask({
      frequency: "monthly",
      status: "on_hold",
      currentPeriodKey: getCurrentPeriodKey("monthly", dec5),
    });
    const yearly = makeRecurringTask({
      frequency: "yearly",
      status: "completed",
      currentPeriodKey: getCurrentPeriodKey("yearly", dec5),
    });

    expect(withComputedRecurringMeta(weekly, dec5).effectiveStatus).toBe(
      "in_progress"
    );
    expect(withComputedRecurringMeta(weekly, dec7).effectiveStatus).toBe(
      "pending"
    );

    expect(withComputedRecurringMeta(monthly, dec7).effectiveStatus).toBe(
      "on_hold"
    );
    expect(withComputedRecurringMeta(monthly, jan1).effectiveStatus).toBe(
      "pending"
    );

    expect(withComputedRecurringMeta(yearly, dec7).effectiveStatus).toBe(
      "completed"
    );
    expect(withComputedRecurringMeta(yearly, jan1).effectiveStatus).toBe(
      "pending"
    );
  });

  it("sorts recurring tasks by frequency (daily -> yearly) and then priority", () => {
    const ref = new Date(2026, 11, 5);
    const items = [
      withComputedRecurringMeta(
        makeRecurringTask({ id: "y", title: "Yearly Audit", frequency: "yearly", priority: "urgent" }),
        ref
      ),
      withComputedRecurringMeta(
        makeRecurringTask({ id: "d-low", title: "Daily Low", frequency: "daily", priority: "low" }),
        ref
      ),
      withComputedRecurringMeta(
        makeRecurringTask({ id: "d-high", title: "Daily High", frequency: "daily", priority: "high" }),
        ref
      ),
      withComputedRecurringMeta(
        makeRecurringTask({ id: "w", title: "Weekly Sync", frequency: "weekly", priority: "medium" }),
        ref
      ),
    ];

    const sorted = sortRecurringTasks(items);
    expect(sorted.map((t) => t.id)).toEqual(["d-high", "d-low", "w", "y"]);
  });
});
