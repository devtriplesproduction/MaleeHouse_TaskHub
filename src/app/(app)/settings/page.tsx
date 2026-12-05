import { SettingsClient } from "@/components/dashboard/settings-client";
import { requireAdminUser } from "@/lib/auth/server";
import { readCollection, readSettings } from "@/lib/db/json-db";
import { toSafeUser } from "@/lib/db/queries";
import type {
  Category,
  Company,
  Department,
  Employee,
  User,
} from "@/types/domain";

export default async function SettingsPage() {
  const session = await requireAdminUser();

  const [departments, categories, users, employees, companies, settings] =
    await Promise.all([
      readCollection<Department>("departments"),
      readCollection<Category>("categories"),
      readCollection<User>("users"),
      readCollection<Employee>("employees"),
      readCollection<Company>("companies"),
      readSettings(),
    ]);

  const safeUsers = users.map(toSafeUser);
  const currentUser =
    safeUsers.find((u) => u.id === session.userId) ?? safeUsers[0] ?? null;

  return (
    <SettingsClient
      currentUser={currentUser}
      departments={departments.sort((a, b) => a.order - b.order)}
      categories={categories}
      users={safeUsers}
      employees={[...employees].sort((a, b) => a.name.localeCompare(b.name))}
      companies={[...companies].sort((a, b) => a.name.localeCompare(b.name))}
      settings={settings}
    />
  );
}
