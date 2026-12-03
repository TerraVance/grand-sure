"use client";

import { ActionForm } from "@/features/admin/ActionForm";
import { saveSkuAction } from "@/features/admin/master-actions";
import { adminInput, adminMuted, adminPrimaryBtn } from "@/features/admin/styles";

export type SkuFormValues = {
  id?: string;
  code: string;
  name: string;
  category: string;
  unit: string;
  hsn: string;
  gstRate: number;
  reorderLevel: number;
  defaultPurchasePrice: number;
  defaultSalePrice: number;
  active: boolean;
};

export function SkuForm({
  initial,
  categorySuggestions = [],
  unitSuggestions = [],
}: {
  initial?: SkuFormValues;
  /** Categories you already used — type a new one anytime */
  categorySuggestions?: string[];
  unitSuggestions?: string[];
}) {
  return (
    <ActionForm action={saveSkuAction} className="grid items-start gap-4 sm:grid-cols-2">
      {initial?.id ? <input type="hidden" name="id" value={initial.id} /> : null}

      <label className="block text-sm sm:col-span-1">
        <span className={adminMuted}>Item code (you invent this)</span>
        <input
          name="code"
          required
          placeholder="Any code you use in the shop"
          defaultValue={initial?.code}
          className={`${adminInput} mt-1.5`}
        />
      </label>
      <label className="block text-sm">
        <span className={adminMuted}>Item name (prints on invoice)</span>
        <input
          name="name"
          required
          placeholder="Whatever you call it for the customer"
          defaultValue={initial?.name}
          className={`${adminInput} mt-1.5`}
        />
      </label>
      <label className="block text-sm">
        <span className={adminMuted}>Category (you type — not a fixed list)</span>
        <input
          name="category"
          required
          list="sku-category-suggestions"
          placeholder="e.g. your own group name"
          defaultValue={initial?.category}
          className={`${adminInput} mt-1.5`}
        />
        <datalist id="sku-category-suggestions">
          {categorySuggestions.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </label>
      <label className="block text-sm">
        <span className={adminMuted}>Unit (you type)</span>
        <input
          name="unit"
          required
          list="sku-unit-suggestions"
          placeholder="e.g. pcs, set, mtr, kg"
          defaultValue={initial?.unit}
          className={`${adminInput} mt-1.5`}
        />
        <datalist id="sku-unit-suggestions">
          {unitSuggestions.map((u) => (
            <option key={u} value={u} />
          ))}
        </datalist>
      </label>
      <label className="block text-sm">
        <span className={adminMuted}>HSN (you enter — prints on invoice)</span>
        <input name="hsn" placeholder="Leave blank if not needed" defaultValue={initial?.hsn} className={`${adminInput} mt-1.5`} />
      </label>
      <label className="block text-sm">
        <span className={adminMuted}>GST % (you enter — used on invoice)</span>
        <input
          name="gstRate"
          type="number"
          min={0}
          step="0.01"
          required
          placeholder="e.g. 18"
          defaultValue={initial?.gstRate ?? ""}
          className={`${adminInput} mt-1.5`}
        />
      </label>
      <label className="block text-sm">
        <span className={adminMuted}>Buy price ₹ (optional default)</span>
        <input
          name="defaultPurchasePrice"
          type="number"
          min={0}
          step="0.01"
          defaultValue={initial?.defaultPurchasePrice ?? 0}
          className={`${adminInput} mt-1.5`}
        />
      </label>
      <label className="block text-sm">
        <span className={adminMuted}>Sell price ₹ (default invoice rate)</span>
        <input
          name="defaultSalePrice"
          type="number"
          min={0}
          step="0.01"
          required
          defaultValue={initial?.defaultSalePrice ?? ""}
          className={`${adminInput} mt-1.5`}
        />
      </label>
      <label className="block text-sm">
        <span className={adminMuted}>Reorder alert qty (optional)</span>
        <input
          name="reorderLevel"
          type="number"
          min={0}
          step="0.001"
          defaultValue={initial?.reorderLevel ?? 0}
          className={`${adminInput} mt-1.5`}
        />
      </label>
      <label className="flex items-center gap-2 pt-7 text-sm">
        <input type="checkbox" name="active" defaultChecked={initial?.active ?? true} className="h-4 w-4" />
        Active (usable on jobs & invoices)
      </label>

      <div className="sm:col-span-2">
        <button type="submit" className={adminPrimaryBtn}>
          {initial?.id ? "Save item" : "Add item"}
        </button>
      </div>
    </ActionForm>
  );
}
