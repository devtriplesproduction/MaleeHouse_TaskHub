"use server";

import { revalidatePath } from "next/cache";
import { requireSessionUser } from "@/lib/auth/server";
import { canAccessDepartment } from "@/lib/auth/session";
import {
  createRecord,
  getById,
  readSettings,
  updateRecord,
} from "@/lib/db/json-db";
import {
  actionItemCreateSchema,
  convertActionItemSchema,
  meetingCreateSchema,
} from "@/lib/validations/schemas";
import type {
  ActionItem,
  AppSettings,
  Department,
  Meeting,
  Task,
  TaskHistory,
} from "@/types/domain";

export interface MeetingActionResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

export async function createMeetingAction(
  input: unknown
): Promise<MeetingActionResponse<Meeting>> {
  const session = await requireSessionUser();
  const parsed = meetingCreateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid meeting details.",
    };
  }

  const settings = await readSettings();
  if (!canAccessDepartment(session, parsed.data.departmentId, settings)) {
    return { ok: false, error: "You do not have access to this department." };
  }

  const meeting = await createRecord<Meeting>("meetings", {
    ...parsed.data,
    createdById: session.userId,
    isActive: true,
  });

  const dept = await getById<Department>("departments", meeting.departmentId);
  if (dept) {
    revalidatePath(`/${dept.slug}/meetings`);
    revalidatePath(`/${dept.slug}`);
  }
  revalidatePath("/calendar");

  return { ok: true, data: meeting };
}

export async function addActionItemAction(
  input: unknown
): Promise<MeetingActionResponse<ActionItem>> {
  const session = await requireSessionUser();
  const parsed = actionItemCreateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid action item.",
    };
  }

  const settings = await readSettings();
  if (!canAccessDepartment(session, parsed.data.departmentId, settings)) {
    return { ok: false, error: "Forbidden." };
  }

  const item = await createRecord<ActionItem>("action_items", {
    meetingId: parsed.data.meetingId,
    departmentId: parsed.data.departmentId,
    description: parsed.data.description,
    ownerId: parsed.data.ownerId ?? null,
    dueDate: parsed.data.dueDate,
    status: "open",
    convertedTaskId: null,
    isActive: true,
  });

  const dept = await getById<Department>("departments", item.departmentId);
  if (dept) {
    revalidatePath(`/${dept.slug}/meetings`);
  }

  return { ok: true, data: item };
}

/**
 * Pure core conversion function so both the Server Action and Vitest unit tests
 * can execute and verify action-item-to-task conversion cleanly.
 */
export async function convertActionItemCore(
  input: unknown,
  actorId: string,
  actorRole: "admin" | "department_head" | "employee",
  settings: AppSettings
): Promise<MeetingActionResponse<{ task?: Task; actionItem: ActionItem }>> {
  const parsed = convertActionItemSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid conversion details.",
    };
  }

  const actionItem = await getById<ActionItem>(
    "action_items",
    parsed.data.actionItemId
  );
  if (!actionItem || actionItem.isActive === false) {
    return { ok: false, error: "Action item not found." };
  }

  if (actionItem.status === "converted" && actionItem.convertedTaskId) {
    return { ok: false, error: "Action item has already been converted." };
  }

  // Respect configurable Section 11 approval setting
  if (
    settings.requireMeetingApproval &&
    actorRole === "employee" &&
    actionItem.status !== "pending_approval"
  ) {
    const pending = await updateRecord<ActionItem>(
      "action_items",
      actionItem.id,
      {
        status: "pending_approval",
        ownerId: parsed.data.ownerId ?? actionItem.ownerId,
        dueDate: parsed.data.dueDate ?? actionItem.dueDate,
      }
    );
    return {
      ok: true,
      data: { actionItem: pending ?? actionItem },
    };
  }

  const meeting = await getById<Meeting>("meetings", actionItem.meetingId);
  const task = await createRecord<Task>("tasks", {
    departmentId: actionItem.departmentId,
    categoryId: parsed.data.categoryId,
    title: actionItem.description,
    description: meeting
      ? `Converted from meeting "${meeting.title}" (${meeting.date}).`
      : "Converted from meeting action item.",
    responsiblePerson: parsed.data.responsiblePerson || undefined,
    priority: parsed.data.priority,
    status: parsed.data.status,
    dueDate: parsed.data.dueDate ?? actionItem.dueDate,
    assigneeId: parsed.data.ownerId ?? actionItem.ownerId ?? actorId,
    createdById: actorId,
    meetingId: actionItem.meetingId,
    actionItemId: actionItem.id,
    isActive: true,
  });

  const updatedItem = await updateRecord<ActionItem>(
    "action_items",
    actionItem.id,
    {
      status: "converted",
      convertedTaskId: task.id,
      ownerId: task.assigneeId,
      dueDate: task.dueDate,
    }
  );

  await createRecord<TaskHistory>("task_history", {
    taskId: task.id,
    actorId,
    action: "converted_from_meeting",
    details: meeting
      ? `Converted from meeting "${meeting.title}".`
      : "Converted from meeting action item.",
  });

  return {
    ok: true,
    data: { task, actionItem: updatedItem ?? actionItem },
  };
}

export async function convertActionItemToTaskAction(
  input: unknown
): Promise<MeetingActionResponse<{ task?: Task; actionItem: ActionItem }>> {
  const session = await requireSessionUser();
  const settings = await readSettings();
  const result = await convertActionItemCore(
    input,
    session.userId,
    session.role,
    settings
  );

  if (result.ok && result.data?.actionItem) {
    const dept = await getById<Department>(
      "departments",
      result.data.actionItem.departmentId
    );
    revalidatePath("/dashboard");
    if (dept) {
      revalidatePath(`/${dept.slug}`);
      revalidatePath(`/${dept.slug}/tasks`);
      revalidatePath(`/${dept.slug}/meetings`);
    }
    revalidatePath("/reports");
    revalidatePath("/calendar");
  }

  return result;
}
