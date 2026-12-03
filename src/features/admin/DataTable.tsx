import type { ReactNode } from "react";
import { cn } from "@/lib/format";
import { adminTableWrap, adminTd, adminTh, adminTr } from "@/features/admin/styles";

export type DataTableColumn<T> = {
  key: string;
  header: string;
  className?: string;
  cell: (row: T) => ReactNode;
};

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  empty,
  className,
}: {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  empty?: ReactNode;
  className?: string;
}) {
  if (rows.length === 0 && empty) {
    return <>{empty}</>;
  }

  return (
    <div className={cn(adminTableWrap, className)}>
      <table className="w-full min-w-[640px] border-collapse font-sans">
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key} className={cn(adminTh, col.className)}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} className={adminTr}>
              {columns.map((col) => (
                <td key={col.key} className={cn(adminTd, col.className)}>
                  {col.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
