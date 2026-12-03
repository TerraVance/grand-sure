import type { z } from "zod";
import type { Review } from "../types";

/** Parses with zod and throws a single readable Error (never leaks the input values). */
export function parseConfigWith<T>(schema: z.ZodType<T>, raw: unknown, label: string): T {
  const result = schema.safeParse(raw);
  if (result.success) return result.data;
  const problems = result.error.issues
    .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("; ");
  throw new Error(`Invalid ${label} config: ${problems}`);
}

export function byNewest(a: Review, b: Review): number {
  const ta = a.publishedAt ? Date.parse(a.publishedAt) : 0;
  const tb = b.publishedAt ? Date.parse(b.publishedAt) : 0;
  return tb - ta;
}

/** Google caps review replies at 4096 bytes. */
export const MAX_REPLY_BYTES = 4096;
