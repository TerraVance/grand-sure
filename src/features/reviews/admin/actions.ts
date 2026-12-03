"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, ok, type ActionResult } from "@/server/action-result";
import { ValidationError } from "@/server/errors";
import { reviewsService } from "@/server/reviews";
import { requireOwner } from "@/server/session";

const ids = {
  locationId: z.string().min(1).max(64),
  reviewId: z.string().min(1).max(300),
};

const flagSchema = z.object({ ...ids, value: z.enum(["true", "false"]) });
const replySchema = z.object({ ...ids, text: z.string().trim().min(1, "Write a reply first").max(4000) });
const syncSchema = z.object({ locationId: z.string().min(1).max(64) });

function done() {
  revalidatePath("/admin/reviews");
}

export async function syncReviewsAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await requireOwner();
    const parsed = syncSchema.safeParse({ locationId: formData.get("locationId") });
    if (!parsed.success) return fail(new ValidationError("Unknown location"));

    const result = await reviewsService.syncLocation(parsed.data.locationId);
    done();

    if (!result) return fail(new ValidationError("Unknown location"));
    if (result.status === "skipped") return ok("A sync is already running. Refresh in a minute.");
    if (result.status === "error") return fail(new Error(`Sync failed: ${result.message}`));
    return ok(`Synced ${result.fetched} review${result.fetched === 1 ? "" : "s"}`);
  } catch (error) {
    return fail(error);
  }
}

export async function setReviewHiddenAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await requireOwner();
    const parsed = flagSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return fail(new ValidationError("Invalid request"));

    const hidden = parsed.data.value === "true";
    await reviewsService.setHidden(parsed.data.locationId, parsed.data.reviewId, hidden);
    done();
    return ok(hidden ? "Hidden from the site" : "Visible on the site");
  } catch (error) {
    return fail(error);
  }
}

export async function setReviewPinnedAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await requireOwner();
    const parsed = flagSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return fail(new ValidationError("Invalid request"));

    const pinned = parsed.data.value === "true";
    await reviewsService.setPinned(parsed.data.locationId, parsed.data.reviewId, pinned);
    done();
    return ok(pinned ? "Pinned to the top" : "Unpinned");
  } catch (error) {
    return fail(error);
  }
}

export async function replyToReviewAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    await requireOwner();
    const parsed = replySchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return fail(new ValidationError(parsed.error.issues[0]?.message ?? "Invalid reply"));

    await reviewsService.reply(parsed.data.locationId, parsed.data.reviewId, parsed.data.text);
    done();
    return ok("Reply posted");
  } catch (error) {
    return fail(error);
  }
}
