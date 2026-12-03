"use client";

import { useMemo, useState } from "react";
import { useActionState } from "react";
import { FormStatus } from "@/features/admin/FormStatus";
import { saveBomTemplateAction } from "@/features/admin/master-actions";
import { adminInput, adminMuted, adminPrimaryBtn, adminSecondaryBtn } from "@/features/admin/styles";

type SkuOption = { id: string; code: string; name: string };
type Line = { key: string; skuId: string; qty: string };

export function BomTemplateForm({
  skus,
  initial,
}: {
  skus: SkuOption[];
  initial?: {
    id: string;
    name: string;
    description: string;
    systemKw: string;
    active: boolean;
    lines: Array<{ skuId: string; qty: number }>;
  };
}) {
  const [query, setQuery] = useState("");
  const [lines, setLines] = useState<Line[]>(
    initial?.lines.length
      ? initial.lines.map((l) => ({ key: crypto.randomUUID(), skuId: l.skuId, qty: String(l.qty) }))
      : [{ key: crypto.randomUUID(), skuId: "", qty: "1" }],
  );
  const [state, formAction, pending] = useActionState(saveBomTemplateAction, null);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [] as SkuOption[];
    return skus.filter((s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)).slice(0, 8);
  }, [query, skus]);

  const ready = lines.filter((l) => l.skuId && Number(l.qty) > 0);

  function addSku(sku: SkuOption) {
    setLines((current) => {
      const empty = current.find((l) => !l.skuId);
      if (empty) return current.map((l) => (l.key === empty.key ? { ...l, skuId: sku.id } : l));
      return [...current, { key: crypto.randomUUID(), skuId: sku.id, qty: "1" }];
    });
    setQuery("");
  }

  return (
    <form action={formAction} className="space-y-5">
      {initial?.id ? <input type="hidden" name="id" value={initial.id} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className={adminMuted}>Name</span>
          <input name="name" required defaultValue={initial?.name} className={`${adminInput} mt-1.5`} />
        </label>
        <label className="block text-sm">
          <span className={adminMuted}>System kW</span>
          <input name="systemKw" type="number" min={0} step="0.1" defaultValue={initial?.systemKw} className={`${adminInput} mt-1.5`} />
        </label>
        <label className="block text-sm sm:col-span-2">
          <span className={adminMuted}>Description</span>
          <input name="description" defaultValue={initial?.description} className={`${adminInput} mt-1.5`} />
        </label>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="active" defaultChecked={initial?.active ?? true} className="h-4 w-4" />
          Active
        </label>
      </div>

      <div>
        <p className={`${adminMuted} mb-1.5 text-sm`}>Add item (from your catalog)</p>
        <input value={query} onChange={(e) => setQuery(e.target.value)} className={adminInput} placeholder="Search your items" />
        {matches.length > 0 ? (
          <ul className="mt-2 overflow-hidden rounded-xl border border-[#E8E8E8] bg-white">
            {matches.map((sku) => (
              <li key={sku.id}>
                <button type="button" className="flex w-full justify-between px-3 py-2.5 text-left text-sm hover:bg-[#FAFAFA]" onClick={() => addSku(sku)}>
                  <span>{sku.name}</span>
                  <span className={adminMuted}>{sku.code}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="overflow-x-auto border-y border-[#E8E8E8] bg-white">
        <table className="w-full min-w-[480px] text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-[0.12em] text-[#737373]">
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Qty</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {ready.map((line) => {
              const sku = skus.find((s) => s.id === line.skuId);
              return (
                <tr key={line.key} className="border-t border-[#E8E8E8]">
                  <td className="px-4 py-3">
                    <input type="hidden" name="skuId" value={line.skuId} />
                    {sku?.name}
                  </td>
                  <td className="px-4 py-3">
                    <input
                      name="qty"
                      type="number"
                      min={0.001}
                      step="0.001"
                      required
                      value={line.qty}
                      onChange={(e) =>
                        setLines((all) => all.map((l) => (l.key === line.key ? { ...l, qty: e.target.value } : l)))
                      }
                      className={`${adminInput} max-w-[7rem]`}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      className={adminSecondaryBtn}
                      onClick={() => setLines((all) => all.filter((l) => l.key !== line.key))}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <FormStatus state={state} />
      <button type="submit" className={adminPrimaryBtn} disabled={pending || ready.length === 0}>
        {pending ? "Saving…" : initial?.id ? "Save kit" : "Create kit"}
      </button>
    </form>
  );
}
