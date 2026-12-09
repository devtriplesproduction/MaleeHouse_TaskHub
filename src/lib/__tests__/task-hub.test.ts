// @vitest-environment node
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { convertActionItemCore } from "@/actions/meeting-actions";
import {
  createRecord,
  getById,
  readCollection,
  softDeleteRecord,
  writeCollection,
} from "@/lib/db/json-db";
import {
  buildFinancialYear,
  formatResponsiblePersons,
  getDisplayTaskStatus,
  groupTasksByFinancialYearMonth,
  isTaskOverdue,
  parseResponsiblePersons,
} from "@/lib/utils/task-helpers";
import type { ActionItem, AppSettings, Employee, Meeting, Task } from "@/types/domain";
import {
  employeeUpsertSchema,
  recurringTaskCreateSchema,
  taskCreateSchema,
} from "@/lib/validations/schemas";

describe("Overdue calculation", () => {
  const ref = new Date("2026-11-30T12:00:00.000Z");

  it("marks non-completed tasks with past dueDate as overdue", () => {
    expect(
      isTaskOverdue({ dueDate: "2026-11-28", status: "pending" }, ref)
    ).toBe(true);
    expect(
      getDisplayTaskStatus({ dueDate: "2026-11-28", status: "in_progress" }, ref)
    ).toBe("overdue");
  });

  it("never marks completed tasks or future/today tasks as overdue", () => {
    expect(
      isTaskOverdue({ dueDate: "2026-11-28", status: "completed" }, ref)
    ).toBe(false);
    expect(
      isTaskOverdue({ dueDate: "2026-11-30", status: "pending" }, ref)
    ).toBe(false);
    expect(
      isTaskOverdue({ dueDate: "2026-12-05", status: "pending" }, ref)
    ).toBe(false);
  });
});

describe("Financial year & month grouping", () => {
  it("builds April-to-March FY 2026-27 window and groups tasks across 12 months", () => {
    const fy = buildFinancialYear(2026, 4);
    expect(fy.label).toBe("FY 2026-27");
    expect(fy.startDate).toBe("2026-04-01");
    expect(fy.endDate).toBe("2027-03-31");

    const tasks: Task[] = [
      {
        id: "t1",
        departmentId: "dept-1",
        categoryId: "cat-1",
        title: "April task",
        priority: "medium",
        status: "completed",
        dueDate: "2026-04-15",
        createdById: "u1",
        isActive: true,
        createdAt: "2026-04-02T00:00:00.000Z",
        updatedAt: "2026-04-15T00:00:00.000Z",
      },
      {
        id: "t2",
        departmentId: "dept-1",
        categoryId: "cat-1",
        title: "November overdue task",
        priority: "high",
        status: "pending",
        dueDate: "2026-11-10",
        createdById: "u1",
        isActive: true,
        createdAt: "2026-11-01T00:00:00.000Z",
        updatedAt: "2026-11-01T00:00:00.000Z",
      },
    ];

    const grouped = groupTasksByFinancialYearMonth(
      tasks,
      2026,
      4,
      new Date("2026-11-30T00:00:00.000Z")
    );
    expect(grouped).toHaveLength(12);
    expect(grouped[0].monthLabel).toBe("Apr");
    expect(grouped[0].completed).toBe(1);
    expect(grouped[0].created).toBe(1);

    const nov = grouped.find((m) => m.monthKey === "2026-11");
    expect(nov?.pending).toBe(1);
    expect(nov?.overdue).toBe(1);
  });
});

describe("JSON data layer & meeting conversion", () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "maleehouse-test-"));
    process.env.MALEEHOUSE_DATA_DIR = tempDir;
  });

  afterEach(async () => {
    delete process.env.MALEEHOUSE_DATA_DIR;
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it("auto-creates missing files and handles concurrent writes safely", async () => {
    const initial = await readCollection<Task>("tasks");
    expect(initial).toEqual([]);

    await Promise.all(
      Array.from({ length: 10 }, (_, idx) =>
        createRecord<Task>("tasks", {
          departmentId: "dept-acc",
          categoryId: "cat-1",
          title: `Concurrent task ${idx}`,
          priority: "medium",
          status: "pending",
          createdById: "user-1",
          isActive: true,
        })
      )
    );

    const all = await readCollection<Task>("tasks");
    expect(all).toHaveLength(10);

    await softDeleteRecord<Task>("tasks", all[0].id);
    const updated = await getById<Task>("tasks", all[0].id);
    expect(updated?.isActive).toBe(false);
  });

  it("converts meeting action item to a task and links meetingId", async () => {
    await writeCollection<Meeting>("meetings", [
      {
        id: "mtg-100",
        departmentId: "dept-hr",
        title: "HR Weekly Sync",
        date: "2026-11-29",
        attendees: ["Sneha"],
        agenda: "Onboarding",
        discussionNotes: "Notes",
        decisions: "Proceed",
        createdById: "user-hr",
        isActive: true,
        createdAt: "2026-11-29T00:00:00.000Z",
        updatedAt: "2026-11-29T00:00:00.000Z",
      },
    ]);

    await writeCollection<ActionItem>("action_items", [
      {
        id: "ai-100",
        meetingId: "mtg-100",
        departmentId: "dept-hr",
        description: "Prepare welcome kit",
        status: "open",
        isActive: true,
        createdAt: "2026-11-29T00:00:00.000Z",
        updatedAt: "2026-11-29T00:00:00.000Z",
      },
    ]);

    const settings: AppSettings = {
      id: "default",
      financialYearStartMonth: 4,
      allowAllDepartmentsVisible: false,
      whoCanAssign: "all_in_department",
      requireMeetingApproval: false,
      updatedAt: "2026-11-29T00:00:00.000Z",
    };

    const res = await convertActionItemCore(
      {
        actionItemId: "ai-100",
        categoryId: "cat-hr-1",
        ownerId: "user-hr",
        dueDate: "2026-12-05",
        status: "pending",
        priority: "high",
      },
      "user-hr",
      "department_head",
      settings
    );

    expect(res.ok).toBe(true);
    expect(res.data?.task?.meetingId).toBe("mtg-100");
    expect(res.data?.task?.actionItemId).toBe("ai-100");
    expect(res.data?.actionItem.status).toBe("converted");
    expect(res.data?.actionItem.convertedTaskId).toBe(res.data?.task?.id);
  });

  it("validates and persists employees for responsible person selection", async () => {
    const valid = employeeUpsertSchema.safeParse({
      name: "  Rahul Sharma  ",
      designation: "Surveyor",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.name).toBe("Rahul Sharma");
      expect(valid.data.isActive).toBe(true);
    }

    const invalid = employeeUpsertSchema.safeParse({ name: "A" });
    expect(invalid.success).toBe(false);

    const created = await createRecord<Employee>("employees", {
      name: "Rahul Sharma",
      designation: "Surveyor",
      isActive: true,
    });
    const all = await readCollection<Employee>("employees");
    expect(all).toHaveLength(1);
    expect(all[0].id).toBe(created.id);
    expect(all[0].name).toBe("Rahul Sharma");
  });

  it("parses, formats, and validates multiple responsible persons", () => {
    expect(parseResponsiblePersons(undefined)).toEqual([]);
    expect(parseResponsiblePersons("")).toEqual([]);
    expect(
      parseResponsiblePersons("Rahul Sharma, Priya Patel , rahul sharma, ")
    ).toEqual(["Rahul Sharma", "Priya Patel"]);

    expect(
      formatResponsiblePersons(["Rahul Sharma", "Priya Patel", "Rahul Sharma"])
    ).toBe("Rahul Sharma, Priya Patel");

    const multiNames =
      "Aarav Mehta, Bhavna Singh, Chirag Patel, Divya Nair, Eshan Verma, Farah Khan, Gautam Rao";
    const taskParsed = taskCreateSchema.safeParse({
      departmentId: "dept-1",
      categoryId: "cat-1",
      title: "Multi-owner task",
      responsiblePerson: multiNames,
      priority: "medium",
      status: "pending",
    });
    expect(taskParsed.success).toBe(true);

    const recurringParsed = recurringTaskCreateSchema.safeParse({
      departmentId: "dept-1",
      title: "Multi-owner recurring task",
      frequency: "weekly",
      priority: "high",
      responsiblePerson: multiNames,
    });
    expect(recurringParsed.success).toBe(true);
  });
});
