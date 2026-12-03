import { after } from "next/server";
import { createReviewsService, readLocationsFromEnv } from "review-hub";
import { createReviewsHttp } from "review-hub/http";
import { createPrismaReviewStore } from "review-hub/prisma";
import { getContent } from "@/content";
import { prisma } from "@/server/db";

/**
 * The only place this app touches the review-hub package: it plugs in our database, our env
 * config and Next.js' `after()`. Everything else (providers, sync agent, moderation, HTTP
 * handlers) lives in packages/review-hub.
 *
 * Locations are read lazily, so a bad REVIEWS_LOCATIONS value shows up as a clear status
 * on /admin/reviews instead of breaking `next build`.
 */
export const reviewsService = createReviewsService({
  store: createPrismaReviewStore(prisma),
  locations: () => {
    const { business } = getContent();
    return readLocationsFromEnv(process.env, { name: business.name, reviewsUrl: business.mapsLink });
  },
});

export const reviewsHttp = createReviewsHttp({
  service: reviewsService,
  cronSecret: () => process.env.CRON_SECRET,
  scheduleBackground: (task) => after(task),
});
