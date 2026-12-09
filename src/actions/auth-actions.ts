"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { getSessionUser } from "@/lib/auth/server";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth/session";
import { createRecord, readCollection, updateRecord } from "@/lib/db/json-db";
import {
  loginSchema,
  setupAccountSchema,
  updateCredentialsSchema,
} from "@/lib/validations/schemas";
import type { User } from "@/types/domain";

export interface AuthActionResult {
  ok: boolean;
  error?: string;
}

export async function setupOwnerAccountAction(formData: {
  name: string;
  identifier: string;
  password: string;
  confirmPassword: string;
}): Promise<AuthActionResult> {
  const parsed = setupAccountSchema.safeParse(formData);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid account details.",
    };
  }

  const existingUsers = await readCollection<User>("users");
  if (existingUsers.length > 0) {
    return {
      ok: false,
      error: "An account is already configured. Please sign in.",
    };
  }

  await createRecord<User>("users", {
    name: parsed.data.name,
    email: parsed.data.identifier,
    passwordHash: hashPassword(parsed.data.password),
    role: "admin",
    departmentId: null,
    isActive: true,
  });

  return { ok: true };
}

export async function loginAction(formData: {
  identifier: string;
  password: string;
}): Promise<AuthActionResult> {
  const parsed = loginSchema.safeParse(formData);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid credentials.",
    };
  }

  const users = await readCollection<User>("users");
  const user = users.find(
    (u) =>
      u.isActive !== false &&
      u.email.toLowerCase() === parsed.data.identifier.toLowerCase()
  );

  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    return { ok: false, error: "Invalid User ID / email or password." };
  }

  const token = await signSessionToken({
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    departmentId: user.departmentId,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 7,
  });

  return { ok: true };
}

export async function logoutAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
  redirect("/login");
}

export async function updateCredentialsAction(formData: {
  name: string;
  identifier: string;
  newPassword?: string;
  confirmNewPassword?: string;
}): Promise<AuthActionResult> {
  const session = await getSessionUser();
  const parsed = updateCredentialsSchema.safeParse(formData);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid input.",
    };
  }

  const users = await readCollection<User>("users");
  const targetUser = session
    ? users.find((u) => u.id === session.userId && u.isActive !== false)
    : users.find((u) => u.isActive !== false);

  if (!targetUser) {
    return { ok: false, error: "Account not found." };
  }

  const patch: Partial<Omit<User, "id" | "createdAt">> = {
    name: parsed.data.name,
    email: parsed.data.identifier,
  };

  if (parsed.data.newPassword && parsed.data.newPassword.length >= 4) {
    patch.passwordHash = hashPassword(parsed.data.newPassword);
  }

  const updated = await updateRecord<User>("users", targetUser.id, patch);
  if (!updated) {
    return { ok: false, error: "Failed to update account." };
  }

  if (session) {
    const token = await signSessionToken({
      userId: updated.id,
      email: updated.email,
      name: updated.name,
      role: updated.role,
      departmentId: updated.departmentId,
    });

    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 7,
    });

    revalidatePath("/settings");
    revalidatePath("/dashboard");
  }

  return { ok: true };
}
