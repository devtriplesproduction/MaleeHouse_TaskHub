import { LoginForm } from "@/components/auth/login-form";
import { readCollection } from "@/lib/db/json-db";
import type { User } from "@/types/domain";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const users = await readCollection<User>("users");
  const activeUser = users.find((u) => u.isActive !== false) ?? null;
  const needsSetup = !activeUser;

  return (
    <div className="app-ambient-bg flex min-h-screen items-center justify-center p-4">
      <LoginForm
        initialNeedsSetup={needsSetup}
        existingUser={
          activeUser
            ? { name: activeUser.name, identifier: activeUser.email }
            : null
        }
      />
    </div>
  );
}
