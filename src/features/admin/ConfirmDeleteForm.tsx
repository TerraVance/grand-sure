"use client";

import { useActionState, type ReactNode } from "react";
import { FormStatus } from "@/features/admin/FormStatus";
import { adminSecondaryBtn } from "@/features/admin/styles";
import type { ActionResult } from "@/server/action-result";

type DeleteAction = (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;

export function ConfirmDeleteForm({
  action,
  id,
  confirmMessage,
  label = "Delete",
  className,
  children,
}: {
  action: DeleteAction;
  id: string;
  confirmMessage: string;
  label?: string;
  className?: string;
  children?: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, null);

  return (
    <form
      className={className}
      action={formAction}
      onSubmit={(event) => {
        if (!window.confirm(confirmMessage)) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="id" value={id} />
      {children}
      <button
        type="submit"
        disabled={pending}
        className={`${adminSecondaryBtn} border-[#8B1E1E]/30 text-[#8B1E1E] hover:border-[#8B1E1E] hover:bg-[#8B1E1E]/5`}
      >
        {pending ? "Deleting…" : label}
      </button>
      <div className="mt-2">
        <FormStatus state={state} />
      </div>
    </form>
  );
}
