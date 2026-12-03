"use client";

import { useActionState, type ReactNode } from "react";
import { FormStatus } from "@/features/admin/FormStatus";
import type { ActionResult } from "@/server/action-result";

type Action = (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;

export function ActionForm({
  action,
  children,
  className,
  onSuccessClear = false,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  onSuccessClear?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);

  return (
    <form action={formAction} className={className} data-pending={pending ? "true" : "false"}>
      <fieldset disabled={pending} className="contents">
        {children}
      </fieldset>
      <div className="mt-3">
        <FormStatus state={onSuccessClear && state?.ok ? null : state} />
        {pending ? <p className="text-sm text-[#737373]">Working…</p> : null}
      </div>
    </form>
  );
}
