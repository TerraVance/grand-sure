"use client";

import { useActionState, useMemo, useState } from "react";
import { createAndConfirmReceiptAction } from "@/features/admin/ops-actions";
import { FormStatus } from "@/features/admin/FormStatus";
import { adminInput, adminPrimaryBtn, adminSecondaryBtn, adminMuted } from "@/features/admin/styles";

type SkuOption = {
  id: string;
  code: string;
  name: string;
  defaultPurchasePrice: number;
};

type Line = { key: string; skuId: string; qty: string; unitCost: string };

export function ReceiveForm({
  suppliers,
  skus,
  godownId,
}: {
  suppliers: Array<{ id: string; name: string }>;
  skus: SkuOption[];
  godownId: string;
}) {
  const [lines, setLines] = useState<Line[]>([
    { key: crypto.randomUUID(), skuId: "", qty: "1", unitCost: "0" },
  ]);
  const [query, setQuery] = useState("");
  const [state, formAction, pending] = useActionState(createAndConfirmReceiptAction, null);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [] as SkuOption[];
    return skus
      .filter((s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q))
      .slice(0, 8);
  }, [query, skus]);

  const readyLines = lines.filter((l) => l.skuId && Number(l.qty) > 0);

  function addSku(sku: SkuOption) {
    setLines((current) => {
      const empty = current.find((l) => !l.skuId);
      if (empty) {
        return current.map((l) =>
          l.key === empty.key
            ? { ...l, skuId: sku.id, unitCost: String(sku.defaultPurchasePrice) }
            : l,
        );
      }
      return [
        ...current,
        {
          key: crypto.randomUUID(),
          skuId: sku.id,
          qty: "1",
          unitCost: String(sku.defaultPurchasePrice),
        },
      ];
    });
    setQuery("");
  }

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="godownId" value={godownId} />

      <div className="grid gap-4 md:grid-cols-3">
        <label className="block text-sm">
          <span className={adminMuted}>Supplier</span>
          <select name="supplierId" required className={`${adminInput} mt-1.5`} defaultValue="">
            <option value="" disabled>
              Select supplier
            </option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          <span className={adminMuted}>Bill no</span>
          <input name="billNo" className={`${adminInput} mt-1.5`} placeholder="Optional" />
        </label>
        <label className="block text-sm">
          <span className={adminMuted}>Date</span>
          <input
            className={`${adminInput} mt-1.5`}
            value={new Intl.DateTimeFormat("en-IN").format(new Date())}
            readOnly
          />
        </label>
      </div>

      <div>
        <p className={`${adminMuted} mb-1.5 text-sm`}>Add item (from your catalog)</p>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className={adminInput}
          placeholder="Search name or code"
          autoComplete="off"
        />
        {matches.length > 0 ? (
          <ul className="mt-2 overflow-hidden rounded-xl border border-[#E8E8E8] bg-white">
            {matches.map((sku) => (
              <li key={sku.id}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-[#FAFAFA]"
                  onClick={() => addSku(sku)}
                >
                  <span>{sku.name}</span>
                  <span className={adminMuted}>{sku.code}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="overflow-x-auto border-y border-[#E8E8E8] bg-white">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-[0.12em] text-[#737373]">
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Qty</th>
              <th className="px-4 py-3">Rate</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {readyLines.map((line) => {
              const sku = skus.find((s) => s.id === line.skuId);
              const index = lines.findIndex((l) => l.key === line.key);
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
                        setLines((all) =>
                          all.map((l, i) => (i === index ? { ...l, qty: e.target.value } : l)),
                        )
                      }
                      className={`${adminInput} max-w-[7rem]`}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <input
                      name="unitCost"
                      type="number"
                      min={0}
                      step="0.01"
                      value={line.unitCost}
                      onChange={(e) =>
                        setLines((all) =>
                          all.map((l, i) => (i === index ? { ...l, unitCost: e.target.value } : l)),
                        )
                      }
                      className={`${adminInput} max-w-[8rem]`}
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
            {readyLines.length === 0 ? (
              <tr className="border-t border-[#E8E8E8]">
                <td colSpan={4} className={`px-4 py-6 ${adminMuted}`}>
                  Search and add at least one item.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      <FormStatus state={state} />

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className={adminSecondaryBtn}
          onClick={() =>
            setLines((all) => [...all, { key: crypto.randomUUID(), skuId: "", qty: "1", unitCost: "0" }])
          }
        >
          Add line
        </button>
        <button type="submit" className={adminPrimaryBtn} disabled={pending || readyLines.length === 0}>
          {pending ? "Confirming…" : "Confirm arrival"}
        </button>
      </div>
    </form>
  );
}
