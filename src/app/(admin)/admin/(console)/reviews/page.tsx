import Link from "next/link";
import type { LocationStatus } from "review-hub";
import { ActionForm } from "@/features/admin/ActionForm";
import { AdminSection } from "@/features/admin/AdminSection";
import { DataTable } from "@/features/admin/DataTable";
import { EmptyState } from "@/features/admin/EmptyState";
import { HelpCallout } from "@/features/admin/HelpCallout";
import { PageHeader } from "@/features/admin/PageHeader";
import { adminGhostBtn, adminInput, adminMuted, adminPrimaryBtn, adminSecondaryBtn } from "@/features/admin/styles";
import {
  replyToReviewAction,
  setReviewHiddenAction,
  setReviewPinnedAction,
  syncReviewsAction,
} from "@/features/reviews/admin/actions";
import { cn } from "@/lib/format";
import { reviewsService } from "@/server/reviews";
import { requireAdmin } from "@/server/session";

const PAGE_SIZE = 20;

const dateTime = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

const day = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });

function when(date: Date | string | null | undefined, formatter = dateTime) {
  if (!date) return "Never";
  const value = typeof date === "string" ? new Date(date) : date;
  return Number.isNaN(value.getTime()) ? "Never" : formatter.format(value);
}

function toPositiveInt(value: string | undefined, fallback: number) {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : fallback;
}

export default async function ReviewsAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ location?: string; page?: string }>;
}) {
  const session = await requireAdmin();
  const header = (
    <PageHeader
      title="Reviews"
      description="Reviews shown on the website. They are copied from the provider by a background sync; you can hide, pin and reply here."
    />
  );

  if (session.user.role !== "OWNER") {
    return (
      <div>
        {header}
        <HelpCallout title="Owner only">
          <p>Only the OWNER account can manage reviews.</p>
        </HelpCallout>
      </div>
    );
  }

  const configProblem = reviewsService.configError();
  if (configProblem) {
    return (
      <div>
        {header}
        <HelpCallout title="Review settings need fixing">
          <p>{configProblem}</p>
          <p>Fix the REVIEWS_LOCATIONS environment variable and redeploy.</p>
        </HelpCallout>
      </div>
    );
  }

  const statuses = await reviewsService.getStatus();
  if (statuses.length === 0) {
    return (
      <div>
        {header}
        <EmptyState
          title="No review source connected yet"
          description="Add Google credentials to the environment (see the Google reviews section of the README), redeploy, then press “Sync now” here. Until then the website simply hides the reviews section."
        />
      </div>
    );
  }

  const params = await searchParams;
  const selected = statuses.find((status) => status.id === params.location) ?? statuses[0];
  const page = toPositiveInt(params.page, 1);
  const managed = await reviewsService.listManagedReviews(selected.id, {
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  });
  const reviews = managed?.reviews ?? [];
  const total = managed?.total ?? 0;
  const lastPage = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (nextPage: number) => `/admin/reviews?location=${encodeURIComponent(selected.id)}&page=${nextPage}`;

  return (
    <div>
      {header}

      {statuses.length > 1 ? (
        <nav aria-label="Locations" className="mb-6 flex flex-wrap gap-2">
          {statuses.map((status) => (
            <Link
              key={status.id}
              href={`/admin/reviews?location=${encodeURIComponent(status.id)}`}
              aria-current={status.id === selected.id ? "page" : undefined}
              className={cn(status.id === selected.id ? adminPrimaryBtn : adminSecondaryBtn)}
            >
              {status.name}
            </Link>
          ))}
        </nav>
      ) : null}

      <StatusCard status={selected} />

      <AdminSection
        title="Reviews"
        hint="Hidden reviews disappear from the website. Pinned reviews go first. The public API is cached for a few minutes, so changes can take up to 5 minutes to show."
      >
        <DataTable
          rows={reviews}
          rowKey={(review) => review.id}
          empty={<p className={cn(adminMuted, "text-sm")}>No reviews stored yet. Press “Sync now”.</p>}
          columns={[
            {
              key: "review",
              header: "Review",
              className: "min-w-[280px] max-w-[460px]",
              cell: (review) => (
                <div>
                  <p className="font-medium">
                    <span aria-label={`${review.rating} out of 5`}>{"★".repeat(review.rating)}</span>{" "}
                    {review.authorName}
                    <span className={cn(adminMuted, "ml-2 text-xs font-normal")}>
                      {review.publishedAt ? when(review.publishedAt, day) : null}
                    </span>
                  </p>
                  <p className="mt-1 whitespace-pre-line text-sm">{review.text}</p>
                  {review.reply ? (
                    <p className={cn(adminMuted, "mt-2 whitespace-pre-line border-l-2 border-[#E8E8E8] pl-3 text-sm")}>
                      <span className="font-medium text-[#0A0A0A]">Your reply: </span>
                      {review.reply.text}
                    </p>
                  ) : null}
                </div>
              ),
            },
            {
              key: "state",
              header: "On site",
              cell: (review) => (
                <div className="flex flex-col gap-1 text-xs font-medium">
                  <span className={review.isHidden ? "text-[#8B1E1E]" : "text-[#0B1F3A]"}>
                    {review.isHidden ? "Hidden" : "Visible"}
                  </span>
                  {review.isPinned ? <span className="text-[#0A0A0A]">Pinned</span> : null}
                </div>
              ),
            },
            {
              key: "actions",
              header: "Actions",
              className: "min-w-[220px]",
              cell: (review) => (
                <div className="flex flex-col items-start gap-1">
                  <div className="flex flex-wrap gap-1">
                    <ActionForm action={setReviewHiddenAction}>
                      <input type="hidden" name="locationId" value={selected.id} />
                      <input type="hidden" name="reviewId" value={review.id} />
                      <input type="hidden" name="value" value={review.isHidden ? "false" : "true"} />
                      <button type="submit" className={adminGhostBtn}>
                        {review.isHidden ? "Show" : "Hide"}
                      </button>
                    </ActionForm>
                    <ActionForm action={setReviewPinnedAction}>
                      <input type="hidden" name="locationId" value={selected.id} />
                      <input type="hidden" name="reviewId" value={review.id} />
                      <input type="hidden" name="value" value={review.isPinned ? "false" : "true"} />
                      <button type="submit" className={adminGhostBtn}>
                        {review.isPinned ? "Unpin" : "Pin"}
                      </button>
                    </ActionForm>
                  </div>
                  {selected.capabilities?.reply ? (
                    <details className="w-full">
                      <summary className={cn(adminGhostBtn, "cursor-pointer")}>
                        {review.reply ? "Edit reply" : "Reply"}
                      </summary>
                      <ActionForm action={replyToReviewAction} className="mt-2 space-y-2">
                        <input type="hidden" name="locationId" value={selected.id} />
                        <input type="hidden" name="reviewId" value={review.id} />
                        <textarea
                          name="text"
                          required
                          rows={3}
                          maxLength={4000}
                          defaultValue={review.reply?.text ?? ""}
                          aria-label={`Reply to ${review.authorName}`}
                          placeholder="Thank you for your feedback…"
                          className={cn(adminInput, "h-auto py-2")}
                        />
                        <button type="submit" className={adminSecondaryBtn}>
                          Post reply to {selected.providerLabel ?? "provider"}
                        </button>
                      </ActionForm>
                    </details>
                  ) : null}
                </div>
              ),
            },
          ]}
        />

        {lastPage > 1 ? (
          <div className="mt-4 flex items-center justify-between text-sm">
            {page > 1 ? (
              <Link href={href(page - 1)} className={adminSecondaryBtn}>
                Previous
              </Link>
            ) : (
              <span />
            )}
            <span className={adminMuted}>
              Page {page} of {lastPage}
            </span>
            {page < lastPage ? (
              <Link href={href(page + 1)} className={adminSecondaryBtn}>
                Next
              </Link>
            ) : (
              <span />
            )}
          </div>
        ) : null}
      </AdminSection>

      <EmbedHelp status={selected} />
    </div>
  );
}

function StatusCard({ status }: { status: LocationStatus }) {
  const { state, counts } = status;
  const problem = status.configProblem;

  return (
    <AdminSection
      title={status.name}
      hint={`${status.providerLabel ?? status.provider} · location “${status.id}”`}
      action={
        <ActionForm action={syncReviewsAction}>
          <input type="hidden" name="locationId" value={status.id} />
          <button type="submit" disabled={Boolean(problem)} className={adminPrimaryBtn}>
            Sync now
          </button>
        </ActionForm>
      }
    >
      {problem ? (
        <p role="alert" className="mb-4 text-sm text-[#8B1E1E]">
          Cannot sync: {problem}
        </p>
      ) : null}

      <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Last synced" value={when(state?.lastSyncedAt)} />
        <Stat
          label="Rating on provider"
          value={
            state?.averageRating != null
              ? `${state.averageRating.toFixed(1)} from ${state.totalReviewCount?.toLocaleString("en-IN") ?? "?"} reviews`
              : "Unknown"
          }
        />
        <Stat label="Stored on our side" value={`${counts.stored} (${counts.hidden} hidden, ${counts.pinned} pinned)`} />
        <Stat
          label="Syncing"
          value={
            status.capabilities?.fullHistory
              ? "Every review, including new ones"
              : status.capabilities
                ? "Latest few reviews only"
                : "Unknown"
          }
        />
      </dl>

      {state?.lastError ? (
        <p role="alert" className="mt-4 text-sm text-[#8B1E1E]">
          Last sync failed ({when(state.lastAttemptAt)}): {state.lastError}. The website keeps showing the previously
          stored reviews.
        </p>
      ) : null}

      {status.capabilities && !status.capabilities.fullHistory ? (
        <p className={cn(adminMuted, "mt-4 text-sm")}>
          This connection uses the Places API, which Google limits to 5 reviews and no replies. Connect the Google
          Business Profile API to get every review and reply from here.
        </p>
      ) : null}
    </AdminSection>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-[0.12em] text-[#737373]">{label}</dt>
      <dd className="mt-1 font-medium">{value}</dd>
    </div>
  );
}

function EmbedHelp({ status }: { status: LocationStatus }) {
  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || "https://your-site.example";
  const snippet = `<script src="${origin}/reviews-widget.js" async></script>\n<review-widget location="${status.id}" limit="6"></review-widget>`;
  const origins = status.allowedOrigins;

  return (
    <AdminSection
      title="Show these reviews on another website"
      hint="Paste this into any page (WordPress, Wix, plain HTML). It is styled in isolation, so the other site's CSS cannot break it."
    >
      <pre className="overflow-x-auto rounded-xl border border-[#E8E8E8] bg-[#FAFAFA] p-4 text-xs leading-relaxed">
        <code>{snippet}</code>
      </pre>
      <p className={cn(adminMuted, "mt-3 text-sm")}>
        {origins.length === 0
          ? "Other sites are not allowed yet. Add their address to REVIEWS_ALLOWED_ORIGINS (or allowedOrigins for this location in REVIEWS_LOCATIONS) and redeploy."
          : origins.includes("*")
            ? "Allowed on: any website."
            : `Allowed on: ${origins.join(", ")}`}
      </p>
    </AdminSection>
  );
}
