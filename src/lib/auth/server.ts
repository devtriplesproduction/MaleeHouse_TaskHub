import type { SessionPayload } from "@/lib/auth/session";
import { readCollection } from "@/lib/db/json-db";
import type { User } from "@/types/domain";

const DEFAULT_ADMIN_SESSION: Omit<SessionPayload, "exp"> = {
  userId: "admin",
  email: "admin@maleehouse.local",
  name: "Admin",
  role: "admin",
  departmentId: null,
};

export async function getSessionUser(): Promise<SessionPayload> {
  const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 365;
  try {
    const users = await readCollection<User>("users");
    const admin =
      users.find((u) => u.isActive !== false && u.role === "admin") ??
      users.find((u) => u.isActive !== false);
    if (admin) {
      return {
        userId: admin.id,
        email: admin.email,
        name: admin.name,
        role: admin.role,
        departmentId: admin.departmentId,
        exp,
      };
    }
  } catch {
    // Fall back to default admin session if users collection is unavailable.
  }
  return { ...DEFAULT_ADMIN_SESSION, exp };
}

export async function requireSessionUser(): Promise<SessionPayload> {
  return getSessionUser();
}

export async function requireAdminUser(): Promise<SessionPayload> {
  return getSessionUser();
}
