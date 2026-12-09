"use server";

import { revalidatePath } from "next/cache";
import { requireSessionUser } from "@/lib/auth/server";
import { canAccessDepartment, canAssignTasks } from "@/lib/auth/session";
import {
  createRecord,
  deleteRecord,
  getById,
  readCollection,
  readSettings,
  softDeleteRecord,
  updateRecord,
} from "@/lib/db/json-db";
import {
  categoryUpsertSchema,
  employeeUpsertSchema,
  subtaskCreateSchema,
  taskCreateSchema,
  taskNoteCreateSchema,
  taskUpdateSchema,
} from "@/lib/validations/schemas";
import type {
  Category,
  Department,
  Employee,
  Subtask,
  Task,
  TaskHistory,
  TaskNote,
} from "@/types/domain";

export interface ActionResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

export async function createTaskAction(
  input: unknown
): Promise<ActionResponse<Task>> {
  const session = await requireSessionUser();
  const parsed = taskCreateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid task data." };
  }

  const settings = await readSettings();
  if (!canAccessDepartment(session, parsed.data.departmentId, settings)) {
    return { ok: false, error: "You do not have access to this department." };
  }

  const assigneeId =
    parsed.data.assigneeId && canAssignTasks(session, settings)
      ? parsed.data.assigneeId
      : session.userId;

  const task = await createRecord<Task>("tasks", {
    ...parsed.data,
    status: "pending",
    assigneeId,
    createdById: session.userId,
    isActive: true,
  });

  await createRecord<TaskHistory>("task_history", {
    taskId: task.id,
    actorId: session.userId,
    action: "created",
    details: `Created task "${task.title}" (${task.status.replace("_", " ")}).`,
  });

  const dept = await getById<Department>("departments", task.departmentId);
  revalidatePath("/dashboard");
  if (dept) {
    revalidatePath(`/${dept.slug}`);
    revalidatePath(`/${dept.slug}/tasks`);
  }
  revalidatePath("/reports");
  revalidatePath("/calendar");

  return { ok: true, data: task };
}

export async function updateTaskAction(
  input: unknown
): Promise<ActionResponse<Task>> {
  const session = await requireSessionUser();
  const parsed = taskUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid update data." };
  }

  const existing = await getById<Task>("tasks", parsed.data.id);
  if (!existing || existing.isActive === false) {
    return { ok: false, error: "Task not found." };
  }

  const settings = await readSettings();
  if (!canAccessDepartment(session, existing.departmentId, settings)) {
    return { ok: false, error: "Forbidden." };
  }

  const { id, ...patch } = parsed.data;
  if (patch.assigneeId !== undefined && !canAssignTasks(session, settings)) {
    delete patch.assigneeId;
  }

  const updated = await updateRecord<Task>("tasks", id, patch);
  if (!updated) return { ok: false, error: "Failed to update task." };

  const changes: string[] = [];
  if (patch.status && patch.status !== existing.status) {
    changes.push(`Status: ${existing.status} -> ${patch.status}`);
  }
  if (patch.priority && patch.priority !== existing.priority) {
    changes.push(`Priority: ${existing.priority} -> ${patch.priority}`);
  }
  if (patch.dueDate !== undefined && patch.dueDate !== existing.dueDate) {
    changes.push(`Due date updated to ${patch.dueDate || "none"}`);
  }
  if (patch.assigneeId !== undefined && patch.assigneeId !== existing.assigneeId) {
    changes.push("Assignee updated");
  }

  await createRecord<TaskHistory>("task_history", {
    taskId: updated.id,
    actorId: session.userId,
    action: patch.status && patch.status !== existing.status ? "status_changed" : "updated",
    details: changes.length > 0 ? changes.join("; ") : "Task details updated.",
  });

  const dept = await getById<Department>("departments", updated.departmentId);
  revalidatePath("/dashboard");
  if (dept) {
    revalidatePath(`/${dept.slug}`);
    revalidatePath(`/${dept.slug}/tasks`);
  }
  revalidatePath("/reports");
  revalidatePath("/calendar");

  return { ok: true, data: updated };
}

export async function softDeleteTaskAction(
  taskId: string
): Promise<ActionResponse> {
  const session = await requireSessionUser();
  const existing = await getById<Task>("tasks", taskId);
  if (!existing) return { ok: false, error: "Task not found." };

  const settings = await readSettings();
  if (!canAccessDepartment(session, existing.departmentId, settings)) {
    return { ok: false, error: "Forbidden." };
  }

  await softDeleteRecord<Task>("tasks", taskId);
  await createRecord<TaskHistory>("task_history", {
    taskId,
    actorId: session.userId,
    action: "deactivated",
    details: `Deactivated task "${existing.title}".`,
  });

  const dept = await getById<Department>("departments", existing.departmentId);
  revalidatePath("/dashboard");
  if (dept) {
    revalidatePath(`/${dept.slug}`);
    revalidatePath(`/${dept.slug}/tasks`);
  }
  revalidatePath("/reports");
  revalidatePath("/calendar");

  return { ok: true };
}

export async function softDeleteTasksAction(
  taskIds: string[]
): Promise<ActionResponse<{ deletedCount: number }>> {
  const uniqueIds = Array.from(new Set(taskIds.filter(Boolean)));
  if (uniqueIds.length === 0) {
    return { ok: false, error: "No tasks selected." };
  }

  const session = await requireSessionUser();
  const settings = await readSettings();

  let deletedCount = 0;
  const touchedDepartmentIds = new Set<string>();

  for (const taskId of uniqueIds) {
    const existing = await getById<Task>("tasks", taskId);
    if (!existing) continue;

    if (!canAccessDepartment(session, existing.departmentId, settings)) {
      return { ok: false, error: "Forbidden." };
    }

    await softDeleteRecord<Task>("tasks", taskId);
    await createRecord<TaskHistory>("task_history", {
      taskId,
      actorId: session.userId,
      action: "deactivated",
      details: `Deactivated task "${existing.title}".`,
    });
    deletedCount += 1;
    touchedDepartmentIds.add(existing.departmentId);
  }

  revalidatePath("/dashboard");
  for (const deptId of touchedDepartmentIds) {
    const dept = await getById<Department>("departments", deptId);
    if (dept) {
      revalidatePath(`/${dept.slug}`);
      revalidatePath(`/${dept.slug}/tasks`);
    }
  }
  revalidatePath("/reports");
  revalidatePath("/calendar");

  return { ok: true, data: { deletedCount } };
}

export async function addSubtaskAction(
  input: unknown
): Promise<ActionResponse<Subtask>> {
  const session = await requireSessionUser();
  const parsed = subtaskCreateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid subtask." };
  }

  const subtask = await createRecord<Subtask>("subtasks", {
    taskId: parsed.data.taskId,
    title: parsed.data.title,
    isCompleted: false,
    isActive: true,
  });

  await createRecord<TaskHistory>("task_history", {
    taskId: parsed.data.taskId,
    actorId: session.userId,
    action: "subtask_added",
    details: `Added subtask "${parsed.data.title}".`,
  });

  revalidatePath("/dashboard");
  return { ok: true, data: subtask };
}

export async function toggleSubtaskAction(
  subtaskId: string,
  isCompleted: boolean
): Promise<ActionResponse<Subtask>> {
  const session = await requireSessionUser();
  const updated = await updateRecord<Subtask>("subtasks", subtaskId, {
    isCompleted,
  });
  if (!updated) return { ok: false, error: "Subtask not found." };

  await createRecord<TaskHistory>("task_history", {
    taskId: updated.taskId,
    actorId: session.userId,
    action: "subtask_toggled",
    details: `${isCompleted ? "Completed" : "Reopened"} subtask "${updated.title}".`,
  });

  revalidatePath("/dashboard");
  return { ok: true, data: updated };
}

export async function addTaskNoteAction(
  input: unknown
): Promise<ActionResponse<TaskNote>> {
  const session = await requireSessionUser();
  const parsed = taskNoteCreateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid note." };
  }

  const note = await createRecord<TaskNote>("task_notes", {
    taskId: parsed.data.taskId,
    authorId: session.userId,
    content: parsed.data.content,
    statusSnapshot: parsed.data.statusSnapshot,
    isActive: true,
  });

  await createRecord<TaskHistory>("task_history", {
    taskId: parsed.data.taskId,
    actorId: session.userId,
    action: "note_added",
    details: `Added progress note: "${parsed.data.content.slice(0, 80)}"`,
  });

  revalidatePath("/dashboard");
  return { ok: true, data: note };
}

export async function createCustomCategoryAction(input: {
  departmentId: string;
  name: string;
}): Promise<ActionResponse<Category>> {
  const session = await requireSessionUser();
  const parsed = categoryUpsertSchema.safeParse({
    departmentId: input.departmentId,
    name: input.name,
    isActive: true,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid category name.",
    };
  }

  const settings = await readSettings();
  if (!canAccessDepartment(session, parsed.data.departmentId, settings)) {
    return { ok: false, error: "You do not have access to this department." };
  }

  const existing = await readCollection<Category>("categories");
  const duplicate = existing.find(
    (c) =>
      c.departmentId === parsed.data.departmentId &&
      c.name.toLowerCase() === parsed.data.name.toLowerCase()
  );

  if (duplicate) {
    if (!duplicate.isActive) {
      const reactivated = await updateRecord<Category>(
        "categories",
        duplicate.id,
        { isActive: true }
      );
      return { ok: true, data: reactivated ?? duplicate };
    }
    return { ok: true, data: duplicate };
  }

  const created = await createRecord<Category>("categories", {
    departmentId: parsed.data.departmentId,
    name: parsed.data.name,
    isActive: true,
  });

  const dept = await getById<Department>("departments", parsed.data.departmentId);
  revalidatePath("/dashboard");
  revalidatePath("/settings");
  if (dept) {
    revalidatePath(`/${dept.slug}`);
    revalidatePath(`/${dept.slug}/tasks`);
  }

  return { ok: true, data: created };
}

export async function createCustomEmployeeAction(input: {
  name: string;
  designation?: string;
}): Promise<ActionResponse<Employee>> {
  await requireSessionUser();
  const parsed = employeeUpsertSchema.safeParse({
    name: input.name,
    designation: input.designation,
    isActive: true,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid employee name.",
    };
  }

  const existing = await readCollection<Employee>("employees");
  const duplicate = existing.find(
    (e) => e.name.trim().toLowerCase() === parsed.data.name.toLowerCase()
  );

  if (duplicate) {
    if (!duplicate.isActive) {
      const reactivated = await updateRecord<Employee>(
        "employees",
        duplicate.id,
        { isActive: true }
      );
      revalidatePath("/dashboard");
      revalidatePath("/settings");
      return { ok: true, data: reactivated ?? duplicate };
    }
    return { ok: true, data: duplicate };
  }

  const created = await createRecord<Employee>("employees", {
    name: parsed.data.name,
    designation: parsed.data.designation || undefined,
    isActive: true,
  });

  revalidatePath("/dashboard");
  revalidatePath("/settings");
  return { ok: true, data: created };
}

export async function upsertDepartmentCategoryAction(input: {
  id?: string;
  departmentId: string;
  companyId?: string | null;
  name: string;
  description?: string;
  isActive?: boolean;
}): Promise<ActionResponse<Category>> {
  const session = await requireSessionUser();
  const parsed = categoryUpsertSchema.safeParse({
    id: input.id,
    departmentId: input.departmentId,
    companyId: input.companyId ?? null,
    name: input.name,
    description: input.description,
    isActive: input.isActive ?? true,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid category.",
    };
  }

  const settings = await readSettings();
  if (!canAccessDepartment(session, parsed.data.departmentId, settings)) {
    return { ok: false, error: "You do not have access to this department." };
  }

  const existing = await readCollection<Category>("categories");
  const duplicate = existing.find(
    (c) =>
      c.id !== parsed.data.id &&
      c.departmentId === parsed.data.departmentId &&
      c.name.toLowerCase() === parsed.data.name.toLowerCase()
  );
  if (duplicate) {
    return {
      ok: false,
      error: `Category "${duplicate.name}" already exists in this department.`,
    };
  }

  let saved: Category | null = null;
  if (parsed.data.id) {
    saved = await updateRecord<Category>("categories", parsed.data.id, {
      name: parsed.data.name,
      companyId: parsed.data.companyId ?? null,
      description: parsed.data.description,
      isActive: parsed.data.isActive,
    });
    if (!saved) return { ok: false, error: "Category not found." };
  } else {
    saved = await createRecord<Category>("categories", {
      departmentId: parsed.data.departmentId,
      companyId: parsed.data.companyId ?? null,
      name: parsed.data.name,
      description: parsed.data.description,
      isActive: parsed.data.isActive,
    });
  }

  const dept = await getById<Department>("departments", parsed.data.departmentId);
  revalidatePath("/dashboard");
  revalidatePath("/settings");
  if (dept) {
    revalidatePath(`/${dept.slug}`);
    revalidatePath(`/${dept.slug}/tasks`);
    revalidatePath(`/${dept.slug}/meetings`);
  }

  return { ok: true, data: saved };
}

export async function toggleDepartmentCategoryAction(
  categoryId: string,
  isActive: boolean
): Promise<ActionResponse<Category>> {
  const session = await requireSessionUser();
  const existing = await getById<Category>("categories", categoryId);
  if (!existing) return { ok: false, error: "Category not found." };

  const settings = await readSettings();
  if (!canAccessDepartment(session, existing.departmentId, settings)) {
    return { ok: false, error: "Forbidden." };
  }

  const updated = await updateRecord<Category>("categories", categoryId, {
    isActive,
  });
  if (!updated) return { ok: false, error: "Category not found." };

  const dept = await getById<Department>("departments", existing.departmentId);
  revalidatePath("/dashboard");
  revalidatePath("/settings");
  if (dept) {
    revalidatePath(`/${dept.slug}`);
    revalidatePath(`/${dept.slug}/tasks`);
    revalidatePath(`/${dept.slug}/meetings`);
  }

  return { ok: true, data: updated };
}

export async function deleteDepartmentCategoryAction(
  categoryId: string
): Promise<ActionResponse> {
  const session = await requireSessionUser();
  const existing = await getById<Category>("categories", categoryId);
  if (!existing) return { ok: false, error: "Category not found." };

  const settings = await readSettings();
  if (!canAccessDepartment(session, existing.departmentId, settings)) {
    return { ok: false, error: "Forbidden." };
  }

  const tasks = await readCollection<Task>("tasks");
  const linkedTasks = tasks.filter((t) => t.categoryId === categoryId);
  for (const t of linkedTasks) {
    await updateRecord<Task>("tasks", t.id, { categoryId: "" });
  }

  const deleted = await deleteRecord<Category>("categories", categoryId);
  if (!deleted) return { ok: false, error: "Category not found." };

  const dept = await getById<Department>("departments", existing.departmentId);
  revalidatePath("/dashboard");
  revalidatePath("/settings");
  revalidatePath("/reports");
  revalidatePath("/calendar");
  if (dept) {
    revalidatePath(`/${dept.slug}`);
    revalidatePath(`/${dept.slug}/tasks`);
    revalidatePath(`/${dept.slug}/meetings`);
    revalidatePath(`/${dept.slug}/categories/${categoryId}`);
  }

  return { ok: true };
}
