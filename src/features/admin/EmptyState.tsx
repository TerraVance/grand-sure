import type { ReactNode } from "react";
import { cn } from "@/lib/format";
import { adminMuted, adminSurface, adminTitle } from "@/features/admin/styles";

export function EmptyState({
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
    <div className={cn(adminSurface, "flex flex-col items-start py-12 md:py-14", className)}>
      <h2 className={cn(adminTitle, "text-xl leading-snug")}>{title}</h2>
      {description ? (
        <p className={cn(adminMuted, "mt-2 max-w-lg text-sm leading-relaxed")}>{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
