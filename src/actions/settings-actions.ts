"use server";

import { revalidatePath } from "next/cache";
import { hashPassword } from "@/lib/auth/password";
import { requireAdminUser } from "@/lib/auth/server";
import {
  createRecord,
  readCollection,
  updateRecord,
  writeSettings,
} from "@/lib/db/json-db";
import {
  categoryUpsertSchema,
  companyUpsertSchema,
  employeeUpsertSchema,
  settingsUpdateSchema,
  userCreateSchema,
} from "@/lib/validations/schemas";
import type {
  AppSettings,
  Category,
  Company,
  Employee,
  User,
} from "@/types/domain";

export interface SettingsActionResult<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

export async function upsertCategoryAction(
  input: unknown
): Promise<SettingsActionResult<Category>> {
  await requireAdminUser();
  const parsed = categoryUpsertSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid category.",
    };
  }

  if (parsed.data.id) {
    const updated = await updateRecord<Category>("categories", parsed.data.id, {
      departmentId: parsed.data.departmentId,
      name: parsed.data.name,
      description: parsed.data.description,
      isActive: parsed.data.isActive,
    });
    if (!updated) return { ok: false, error: "Category not found." };
    revalidatePath("/settings");
    revalidatePath("/dashboard");
    return { ok: true, data: updated };
  }

  const created = await createRecord<Category>("categories", {
    departmentId: parsed.data.departmentId,
    name: parsed.data.name,
    description: parsed.data.description,
    isActive: parsed.data.isActive,
  });
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  return { ok: true, data: created };
}

export async function toggleCategoryAction(
  categoryId: string,
  isActive: boolean
): Promise<SettingsActionResult<Category>> {
  await requireAdminUser();
  const updated = await updateRecord<Category>("categories", categoryId, {
    isActive,
  });
  if (!updated) return { ok: false, error: "Category not found." };
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  return { ok: true, data: updated };
}

export async function createUserAction(
  input: unknown
): Promise<SettingsActionResult> {
  await requireAdminUser();
  const parsed = userCreateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid user details.",
    };
  }

  const existing = await readCollection<User>("users");
  if (
    existing.some(
      (u) => u.email.toLowerCase() === parsed.data.email.toLowerCase()
    )
  ) {
    return { ok: false, error: "A user with this email already exists." };
  }

  const user = await createRecord<User>("users", {
    name: parsed.data.name,
    email: parsed.data.email,
    passwordHash: hashPassword(parsed.data.password),
    role: parsed.data.role,
    departmentId:
      parsed.data.role === "admin" ? null : parsed.data.departmentId ?? null,
    isActive: true,
  });

  revalidatePath("/settings");
  return { ok: true, data: { id: user.id, email: user.email } };
}

export async function toggleUserAction(
  userId: string,
  isActive: boolean
): Promise<SettingsActionResult> {
  const admin = await requireAdminUser();
  if (admin.userId === userId && !isActive) {
    return { ok: false, error: "You cannot deactivate your own account." };
  }
  const updated = await updateRecord<User>("users", userId, { isActive });
  if (!updated) return { ok: false, error: "User not found." };
  revalidatePath("/settings");
  return { ok: true };
}

export async function updateSettingsAction(
  input: unknown
): Promise<SettingsActionResult<AppSettings>> {
  await requireAdminUser();
  const parsed = settingsUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid settings.",
    };
  }

  const next = await writeSettings(parsed.data);
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  revalidatePath("/reports");
  return { ok: true, data: next };
}

export async function upsertEmployeeAction(
  input: unknown
): Promise<SettingsActionResult<Employee>> {
  await requireAdminUser();
  const parsed = employeeUpsertSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid employee details.",
    };
  }

  const existing = await readCollection<Employee>("employees");
  const normalizedName = parsed.data.name.toLowerCase();
  const duplicate = existing.find(
    (e) =>
      e.id !== parsed.data.id && e.name.trim().toLowerCase() === normalizedName
  );
  if (duplicate) {
    return {
      ok: false,
      error: "An employee with this name already exists.",
    };
  }

  if (parsed.data.id) {
    const updated = await updateRecord<Employee>("employees", parsed.data.id, {
      name: parsed.data.name,
      designation: parsed.data.designation || undefined,
      isActive: parsed.data.isActive,
    });
    if (!updated) return { ok: false, error: "Employee not found." };
    revalidatePath("/settings");
    revalidatePath("/dashboard");
    return { ok: true, data: updated };
  }

  const created = await createRecord<Employee>("employees", {
    name: parsed.data.name,
    designation: parsed.data.designation || undefined,
    isActive: parsed.data.isActive,
  });
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  return { ok: true, data: created };
}

export async function toggleEmployeeAction(
  employeeId: string,
  isActive: boolean
): Promise<SettingsActionResult<Employee>> {
  await requireAdminUser();
  const updated = await updateRecord<Employee>("employees", employeeId, {
    isActive,
  });
  if (!updated) return { ok: false, error: "Employee not found." };
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  return { ok: true, data: updated };
}

export async function upsertCompanyAction(
  input: unknown
): Promise<SettingsActionResult<Company>> {
  await requireAdminUser();
  const parsed = companyUpsertSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid company details.",
    };
  }

  const existing = await readCollection<Company>("companies");
  const normalizedName = parsed.data.name.toLowerCase();
  const duplicate = existing.find(
    (c) =>
      c.id !== parsed.data.id && c.name.trim().toLowerCase() === normalizedName
  );
  if (duplicate) {
    return {
      ok: false,
      error: "A company with this name already exists.",
    };
  }

  if (parsed.data.id) {
    const updated = await updateRecord<Company>("companies", parsed.data.id, {
      name: parsed.data.name,
      code: parsed.data.code || undefined,
      isActive: parsed.data.isActive,
    });
    if (!updated) return { ok: false, error: "Company not found." };
    revalidatePath("/settings");
    revalidatePath("/dashboard");
    revalidatePath("/", "layout");
    return { ok: true, data: updated };
  }

  const created = await createRecord<Company>("companies", {
    name: parsed.data.name,
    code: parsed.data.code || undefined,
    isActive: parsed.data.isActive,
  });
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  revalidatePath("/", "layout");
  return { ok: true, data: created };
}

export async function toggleCompanyAction(
  companyId: string,
  isActive: boolean
): Promise<SettingsActionResult<Company>> {
  await requireAdminUser();
  const updated = await updateRecord<Company>("companies", companyId, {
    isActive,
  });
  if (!updated) return { ok: false, error: "Company not found." };
  revalidatePath("/settings");
  revalidatePath("/dashboard");
  revalidatePath("/", "layout");
  return { ok: true, data: updated };
}
