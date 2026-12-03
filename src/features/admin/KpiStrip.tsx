import { cn } from "@/lib/format";
import { adminMuted, adminStack, adminTitle } from "@/features/admin/styles";

export type KpiItem = {
  label: string;
  value: string;
};

export function KpiStrip({ items, className }: { items: KpiItem[]; className?: string }) {
  const visible = items.slice(0, 4);

  return (
    <div
      className={cn(
        adminStack,
        "grid grid-cols-2 gap-4 border-b border-[#E8E8E8] pb-6 sm:grid-cols-4 sm:gap-6",
        className,
      )}
    >
      {visible.map((item) => (
        <div key={item.label} className="min-w-0">
          <p className={cn(adminMuted, "text-xs font-medium uppercase tracking-[0.14em]")}>{item.label}</p>
          <p className={cn(adminTitle, "mt-1.5 truncate text-2xl leading-none md:text-3xl")}>{item.value}</p>
        </div>
      ))}
    </div>
  );
}
