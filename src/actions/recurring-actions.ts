"use server";

import { revalidatePath } from "next/cache";
import { requireSessionUser } from "@/lib/auth/server";
import { canAccessDepartment, canAssignTasks } from "@/lib/auth/session";
import {
  createRecord,
  getById,
  readSettings,
  softDeleteRecord,
  updateRecord,
} from "@/lib/db/json-db";
import { getCurrentPeriodKey } from "@/lib/utils/recurring-helpers";
import {
  recurringTaskCreateSchema,
  recurringTaskStatusSchema,
  recurringTaskUpdateSchema,
} from "@/lib/validations/schemas";
import type { RecurringTask } from "@/types/domain";
import type { ActionResponse } from "@/actions/task-actions";

function revalidateRecurringPaths() {
  revalidatePath("/recurring");
  revalidatePath("/dashboard");
  revalidatePath("/", "layout");
}

export async function createRecurringTaskAction(
  input: unknown
): Promise<ActionResponse<RecurringTask>> {
  const session = await requireSessionUser();
  const parsed = recurringTaskCreateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid recurring task data.",
    };
  }

  const settings = await readSettings();
  if (!canAccessDepartment(session, parsed.data.departmentId, settings)) {
    return { ok: false, error: "You do not have access to this department." };
  }

  const assigneeId =
    parsed.data.assigneeId && canAssignTasks(session, settings)
      ? parsed.data.assigneeId
      : session.userId;

  const currentPeriodKey = getCurrentPeriodKey(parsed.data.frequency);

  const record = await createRecord<RecurringTask>("recurring_tasks", {
    departmentId: parsed.data.departmentId,
    title: parsed.data.title,
    description: parsed.data.description,
    frequency: parsed.data.frequency,
    priority: parsed.data.priority,
    status: "pending",
    currentPeriodKey,
    responsiblePerson: parsed.data.responsiblePerson,
    assigneeId,
    lastCompletedAt: null,
    isPaused: false,
    createdById: session.userId,
    isActive: true,
  });

  revalidateRecurringPaths();
  return { ok: true, data: record };
}

export async function updateRecurringTaskAction(
  input: unknown
): Promise<ActionResponse<RecurringTask>> {
  const session = await requireSessionUser();
  const parsed = recurringTaskUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid recurring task update.",
    };
  }

  const existing = await getById<RecurringTask>("recurring_tasks", parsed.data.id);
  if (!existing || existing.isActive === false) {
    return { ok: false, error: "Recurring task not found." };
  }
  if (
    existing.isPaused &&
    parsed.data.status !== undefined &&
    parsed.data.status !== existing.status
  ) {
    return {
      ok: false,
      error: "This recurring task is paused. Resume it before changing status.",
    };
  }

  const settings = await readSettings();
  const targetDeptId = parsed.data.departmentId ?? existing.departmentId;
  if (!canAccessDepartment(session, targetDeptId, settings)) {
    return { ok: false, error: "You do not have access to this department." };
  }

  const nextFrequency = parsed.data.frequency ?? existing.frequency;
  const activePeriodKey = getCurrentPeriodKey(nextFrequency);
  const nextStatus =
    parsed.data.status ??
    (existing.currentPeriodKey === activePeriodKey ? existing.status : "pending");

  const updated = await updateRecord<RecurringTask>(
    "recurring_tasks",
    existing.id,
    {
      ...(parsed.data.departmentId !== undefined && {
        departmentId: parsed.data.departmentId,
      }),
      ...(parsed.data.title !== undefined && { title: parsed.data.title }),
      ...(parsed.data.description !== undefined && {
        description: parsed.data.description,
      }),
      ...(parsed.data.frequency !== undefined && {
        frequency: parsed.data.frequency,
      }),
      ...(parsed.data.priority !== undefined && {
        priority: parsed.data.priority,
      }),
      ...(parsed.data.responsiblePerson !== undefined && {
        responsiblePerson: parsed.data.responsiblePerson,
      }),
      ...(parsed.data.assigneeId !== undefined &&
        canAssignTasks(session, settings) && {
          assigneeId: parsed.data.assigneeId,
        }),
      status: nextStatus,
      currentPeriodKey: activePeriodKey,
      ...(nextStatus === "completed" && {
        lastCompletedAt: new Date().toISOString(),
      }),
    }
  );

  if (!updated) {
    return { ok: false, error: "Failed to update recurring task." };
  }

  revalidateRecurringPaths();
  return { ok: true, data: updated };
}

export async function updateRecurringTaskStatusAction(
  input: unknown
): Promise<ActionResponse<RecurringTask>> {
  const session = await requireSessionUser();
  const parsed = recurringTaskStatusSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid status update." };
  }

  const existing = await getById<RecurringTask>("recurring_tasks", parsed.data.id);
  if (!existing || existing.isActive === false) {
    return { ok: false, error: "Recurring task not found." };
  }
  if (
    existing.isPaused &&
    parsed.data.status !== undefined &&
    parsed.data.status !== existing.status
  ) {
    return {
      ok: false,
      error: "This recurring task is paused. Resume it before changing status.",
    };
  }

  const settings = await readSettings();
  if (!canAccessDepartment(session, existing.departmentId, settings)) {
    return { ok: false, error: "You do not have access to this department." };
  }

  const activePeriodKey = getCurrentPeriodKey(existing.frequency);
  const updated = await updateRecord<RecurringTask>(
    "recurring_tasks",
    existing.id,
    {
      status: parsed.data.status,
      currentPeriodKey: activePeriodKey,
      ...(parsed.data.status === "completed" && {
        lastCompletedAt: new Date().toISOString(),
      }),
    }
  );

  if (!updated) {
    return { ok: false, error: "Failed to update recurring task status." };
  }

  revalidateRecurringPaths();
  return { ok: true, data: updated };
}

export async function toggleRecurringTaskPauseAction(
  id: string
): Promise<ActionResponse<RecurringTask>> {
  const session = await requireSessionUser();
  const existing = await getById<RecurringTask>("recurring_tasks", id);
  if (!existing || existing.isActive === false) {
    return { ok: false, error: "Recurring task not found." };
  }

  const settings = await readSettings();
  if (!canAccessDepartment(session, existing.departmentId, settings)) {
    return { ok: false, error: "You do not have access to this department." };
  }

  const updated = await updateRecord<RecurringTask>("recurring_tasks", id, {
    isPaused: !existing.isPaused,
  });

  if (!updated) {
    return { ok: false, error: "Failed to update recurring task." };
  }

  revalidateRecurringPaths();
  return { ok: true, data: updated };
}

export async function softDeleteRecurringTaskAction(
  id: string
): Promise<ActionResponse<null>> {
  const session = await requireSessionUser();
  const existing = await getById<RecurringTask>("recurring_tasks", id);
  if (!existing || existing.isActive === false) {
    return { ok: false, error: "Recurring task not found." };
  }

  const settings = await readSettings();
  if (!canAccessDepartment(session, existing.departmentId, settings)) {
    return { ok: false, error: "You do not have access to this department." };
  }

  await softDeleteRecord<RecurringTask>("recurring_tasks", id);
  revalidateRecurringPaths();
  return { ok: true, data: null };
}
