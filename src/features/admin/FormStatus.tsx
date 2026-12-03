import type { ActionResult } from "@/server/action-result";

export function FormStatus({ state }: { state: ActionResult | null | undefined }) {
  if (!state) return null;
  if (state.ok) {
    if (!state.message) return null;
    return (
      <p className="text-sm font-medium text-[#0B1F3A]" role="status">
        {state.message}
      </p>
    );
  }
  return (
    <p className="text-sm text-[#8B1E1E]" role="alert">
      {state.error}
    </p>
  );
}
