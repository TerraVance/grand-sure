import { cn } from "@/lib/format";

export const adminColors = {
  bg: "#FAFAFA",
  surface: "#FFFFFF",
  ink: "#0A0A0A",
  muted: "#737373",
  amber: "#FFB400",
  navy: "#0B1F3A",
  line: "#E8E8E8",
  danger: "#8B1E1E",
} as const;

export const adminCanvas = "min-h-dvh bg-[#FAFAFA] text-[#0A0A0A]";

/** Shared card / panel shell — same radius + padding everywhere */
export const adminSurface =
  "rounded-2xl border border-[#E8E8E8] bg-white p-5 md:p-6";

export const adminInk = "text-[#0A0A0A]";

export const adminMuted = "text-[#737373]";

export const adminTitle = "font-display font-semibold tracking-tight text-[#0A0A0A]";

/** Section title inside a surface */
export const adminSectionTitle = "font-display text-lg font-semibold tracking-tight text-[#0A0A0A]";

/** One-line hint under a section title */
export const adminSectionHint = "mt-1 max-w-2xl text-sm leading-relaxed text-[#737373]";

export const adminLabel = "text-xs font-medium uppercase tracking-[0.14em] text-[#737373]";

/** Vertical rhythm between major blocks on a page */
export const adminStack = "mb-6";

export const adminInput = cn(
  "h-11 w-full rounded-xl border border-[#E8E8E8] bg-white px-3.5 text-sm text-[#0A0A0A]",
  "placeholder:text-[#A3A3A3]",
  "outline-none transition focus:border-[#FFB400] focus:ring-2 focus:ring-[#FFB400]/25",
);

export const adminPrimaryBtn = cn(
  "inline-flex min-h-11 items-center justify-center rounded-xl bg-[#FFB400] px-4 text-sm font-semibold text-[#0A0A0A]",
  "transition hover:brightness-95 active:brightness-90",
  "disabled:cursor-not-allowed disabled:opacity-50",
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFB400]",
);

export const adminSecondaryBtn = cn(
  "inline-flex min-h-11 items-center justify-center rounded-xl border border-[#E8E8E8] bg-white px-4 text-sm font-semibold text-[#0A0A0A]",
  "transition hover:border-[#0A0A0A]/25 hover:bg-[#FAFAFA]",
  "disabled:cursor-not-allowed disabled:opacity-50",
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A]",
);

export const adminGhostBtn = cn(
  "inline-flex min-h-10 items-center justify-center rounded-xl px-3 text-sm font-medium text-[#737373]",
  "transition hover:bg-black/5 hover:text-[#0A0A0A]",
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0A0A0A]",
);

export const adminTableWrap =
  "w-full overflow-x-auto rounded-2xl border border-[#E8E8E8] bg-white";

export const adminTh =
  "px-4 py-3.5 text-left text-xs font-medium uppercase tracking-[0.12em] text-[#737373] first:pl-5 last:pr-5 md:first:pl-6 md:last:pr-6";

export const adminTd =
  "px-4 py-3.5 text-sm text-[#0A0A0A] align-middle first:pl-5 last:pr-5 md:first:pl-6 md:last:pr-6";

export const adminTr = "border-t border-[#E8E8E8]";

export const adminRailBase =
  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition";

export const adminRailIdle = "text-[#737373] hover:bg-black/5 hover:text-[#0A0A0A]";

export const adminRailActive = "bg-[#0B1F3A] text-white hover:bg-[#0B1F3A] hover:text-white";

export const adminFocusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B1F3A]";
