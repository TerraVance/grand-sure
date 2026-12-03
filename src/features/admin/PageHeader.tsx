import type { ReactNode } from "react";
import { cn } from "@/lib/format";
import { adminMuted, adminStack, adminTitle } from "@/features/admin/styles";

export function PageHeader({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        adminStack,
        "flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0 flex-1">
        <h1 className={cn(adminTitle, "text-2xl leading-tight md:text-3xl")}>{title}</h1>
        {description ? (
          <p className={cn(adminMuted, "mt-2 max-w-2xl text-sm leading-relaxed")}>{description}</p>
        ) : null}
      </div>
      {action ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">{action}</div>
      ) : null}
    </header>
  );
}
