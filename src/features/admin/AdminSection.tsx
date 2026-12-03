import type { ReactNode } from "react";
import { cn } from "@/lib/format";
import { adminSectionHint, adminSectionTitle, adminSurface } from "@/features/admin/styles";

/** Consistent boxed block: title, optional hint, content — same padding/gaps everywhere */
export function AdminSection({
  title,
  hint,
  children,
  className,
  action,
  spaced = true,
}: {
  title?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
  /** Bottom margin between page blocks (off inside grids) */
  spaced?: boolean;
}) {
  return (
    <section className={cn(adminSurface, spaced && "mb-6", className)}>
      {title || action ? (
        <div
          className={cn(
            "flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between",
            children ? "mb-4" : null,
          )}
        >
          <div className="min-w-0">
            {title ? <h2 className={adminSectionTitle}>{title}</h2> : null}
            {hint ? <p className={adminSectionHint}>{hint}</p> : null}
          </div>
          {action ? <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}
