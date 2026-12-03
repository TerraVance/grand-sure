"use client";

import { ActionForm } from "@/features/admin/ActionForm";
import { addJobLineAction } from "@/features/admin/master-actions";
import { adminInput, adminMuted, adminPrimaryBtn } from "@/features/admin/styles";

export function AddJobLineForm({
  jobId,
  items,
}: {
  jobId: string;
  items: Array<{ id: string; label: string; salePrice: number }>;
}) {
  if (!items.length) {
    return <p className={`${adminMuted} text-sm`}>No active items yet — add them under Items.</p>;
  }

  return (
    <ActionForm action={addJobLineAction} className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_6.5rem_6.5rem_auto]">
      <input type="hidden" name="jobId" value={jobId} />
      <label className="block min-w-0 text-sm">
        <span className={adminMuted}>Item</span>
        <select name="skuId" required className={`${adminInput} mt-1.5`} defaultValue="">
          <option value="" disabled>
            Select item
          </option>
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        <span className={adminMuted}>Qty</span>
        <input name="qty" type="number" min={0.001} step="0.001" required defaultValue={1} className={`${adminInput} mt-1.5`} />
      </label>
      <label className="block text-sm">
        <span className={adminMuted}>Sale ₹</span>
        <input
          name="unitPrice"
          type="number"
          min={0}
          step="0.01"
          placeholder="auto"
          className={`${adminInput} mt-1.5`}
        />
      </label>
      <button type="submit" className={adminPrimaryBtn}>
        Add to job
      </button>
    </ActionForm>
  );
}
