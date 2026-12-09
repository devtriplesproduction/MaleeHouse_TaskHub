import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/server";

export default async function RootPage() {
  const session = await getSessionUser();
  if (session) {
    redirect("/dashboard");
  }
  redirect("/login");
}
