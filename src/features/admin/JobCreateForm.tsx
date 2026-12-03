"use client";

import { useMemo, useState } from "react";
import { useActionState } from "react";
import { FormStatus } from "@/features/admin/FormStatus";
import { createJobAction } from "@/features/admin/ops-actions";
import { adminInput, adminMuted, adminPrimaryBtn, adminSecondaryBtn } from "@/features/admin/styles";

type Option = { id: string; label: string };
type Line = { key: string; skuId: string; qty: string };

export function JobCreateForm({
  godownId,
  customers,
  templates,
  items,
}: {
  godownId: string;
  customers: Option[];
  templates: Option[];
  items: Option[];
}) {
  const [lines, setLines] = useState<Line[]>([{ key: crypto.randomUUID(), skuId: "", qty: "1" }]);
  const [state, formAction, pending] = useActionState(createJobAction, null);

  const canSubmit = useMemo(() => customers.length > 0 && items.length > 0, [customers.length, items.length]);

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="godownId" value={godownId} />

      <label className="block text-sm">
        <span className={adminMuted}>Customer</span>
        <select name="customerId" required className={`${adminInput} mt-1.5`} defaultValue="">
          <option value="" disabled>
            Select customer
          </option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </label>

      <label className="block text-sm">
        <span className={adminMuted}>Kit (optional — or add items below)</span>
        <select name="templateId" className={`${adminInput} mt-1.5`} defaultValue="">
          <option value="">No kit</option>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </label>

      <div>
        <p className={`${adminMuted} mb-1.5 text-sm`}>Items for this job (add yourself)</p>
        <div className="space-y-2">
          {lines.map((line) => (
            <div key={line.key} className="flex flex-wrap gap-2">
              <select
                name="skuId"
                value={line.skuId}
                onChange={(e) =>
                  setLines((all) => all.map((l) => (l.key === line.key ? { ...l, skuId: e.target.value } : l)))
                }
                className={`${adminInput} min-w-[12rem] flex-1`}
              >
                <option value="">Select item</option>
                {items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
              <input
                name="qty"
                type="number"
                min={0.001}
                step="0.001"
                value={line.qty}
                onChange={(e) =>
                  setLines((all) => all.map((l) => (l.key === line.key ? { ...l, qty: e.target.value } : l)))
                }
                className={`${adminInput} w-24`}
                placeholder="Qty"
              />
              <button
                type="button"
                className={adminSecondaryBtn}
                onClick={() => setLines((all) => (all.length === 1 ? all : all.filter((l) => l.key !== line.key)))}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          className={`${adminSecondaryBtn} mt-2`}
          onClick={() => setLines((all) => [...all, { key: crypto.randomUUID(), skuId: "", qty: "1" }])}
        >
          Add another item
        </button>
      </div>

      <input name="siteAddress" placeholder="Site address (optional)" className={adminInput} />
      <input name="systemKw" type="number" step="0.1" min={0} placeholder="System kW (optional)" className={adminInput} />

      <FormStatus state={state} />
      <button type="submit" className={adminPrimaryBtn} disabled={pending || !canSubmit || !items.length}>
        {pending ? "Creating…" : "Create job"}
      </button>
      {!customers.length ? <p className={`${adminMuted} text-sm`}>Add a customer first.</p> : null}
      {!items.length ? <p className={`${adminMuted} text-sm`}>Add at least one item under Items first.</p> : null}
    </form>
  );
}
