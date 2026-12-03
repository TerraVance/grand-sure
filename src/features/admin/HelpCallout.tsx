import type { ReactNode } from "react";
import { cn } from "@/lib/format";
import { adminMuted, adminStack } from "@/features/admin/styles";

export function HelpCallout({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <aside
      className={cn(
        adminStack,
        "rounded-2xl border border-[#D6E0EC] bg-[#F5F8FC] p-5 md:p-6",
        className,
      )}
    >
      <p className="text-sm font-semibold leading-snug text-[#0B1F3A]">{title}</p>
      <div className={cn(adminMuted, "mt-2 max-w-3xl space-y-1.5 text-sm leading-relaxed")}>{children}</div>
    </aside>
  );
}
