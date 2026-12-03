import type { ReactNode } from "react";
import { AdminShell } from "@/features/admin/AdminShell";
import { requireAdmin } from "@/server/session";

export default async function AdminConsoleLayout({ children }: { children: ReactNode }) {
  const session = await requireAdmin();

  return (
    <AdminShell userName={session.user.name} userRole={session.user.role}>
      {children}
    </AdminShell>
  );
}
