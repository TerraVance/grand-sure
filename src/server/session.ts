import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AppError } from "@/server/errors";

export async function requireAdmin() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/admin/login");
  }
  return session;
}

export async function requireOwner() {
  const session = await requireAdmin();
  if (session.user.role !== "OWNER") {
    throw new AppError("Owner access required", "FORBIDDEN");
  }
  return session;
}
