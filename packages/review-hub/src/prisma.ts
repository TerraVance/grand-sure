import type { PrismaClient } from "@prisma/client";
import type { ListOptions, ReviewCounts, ReviewStore, SaveResult, SyncState } from "./store";
import type { FetchedReviews, ManagedReview, Review, ReviewReply } from "./types";

/**
 * Prisma implementation of ReviewStore.
 *
 * Needs the `ExternalReview` and `ExternalReviewSyncState` models in your schema: copy
 * `prisma/review-hub.prisma` from this package into your schema and run a migration.
 * The model names are deliberately distinctive so they do not collide with a `Review`
 * model you may already have.
 */

const UPSERT_CHUNK = 100;

const ORDER = [
  { isPinned: "desc" as const },
  { publishedAt: { sort: "desc" as const, nulls: "last" as const } },
  { id: "asc" as const },
];

interface Row {
  id: string;
  authorName: string;
  rating: number;
  text: string;
  publishedAt: Date | null;
  replyText: string | null;
  repliedAt: Date | null;
  isHidden: boolean;
  isPinned: boolean;
}

function toReview(row: Row): Review {
  return {
    id: row.id,
    authorName: row.authorName,
    rating: row.rating,
    text: row.text,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    reply: row.replyText
      ? { text: row.replyText, repliedAt: row.repliedAt ? row.repliedAt.toISOString() : null }
      : null,
  };
}

function toManaged(row: Row): ManagedReview {
  return { ...toReview(row), isHidden: row.isHidden, isPinned: row.isPinned };
}

export function createPrismaReviewStore(prisma: PrismaClient): ReviewStore {
  return {
    async getState(locationId): Promise<SyncState | null> {
      const row = await prisma.externalReviewSyncState.findUnique({ where: { locationId } });
      if (!row) return null;
      return {
        provider: row.provider,
        averageRating: row.averageRating,
        totalReviewCount: row.totalReviewCount,
        lastSyncedAt: row.lastSyncedAt,
        lastAttemptAt: row.lastAttemptAt,
        lastError: row.lastError,
      };
    },

    async acquireLock(locationId, now, ttlMs) {
      // Make sure the row exists; safe under concurrent callers.
      await prisma.externalReviewSyncState.createMany({ data: [{ locationId }], skipDuplicates: true });

      // Single conditional UPDATE: exactly one caller can win while the lock is unexpired.
      const claimed = await prisma.externalReviewSyncState.updateMany({
        where: { locationId, OR: [{ lockedUntil: null }, { lockedUntil: { lt: now } }] },
        data: { lockedUntil: new Date(now.getTime() + ttlMs), lastAttemptAt: now },
      });
      return claimed.count === 1;
    },

    async saveSuccess(locationId, fetched: FetchedReviews, now): Promise<SaveResult> {
      const { reviews } = fetched;

      for (let i = 0; i < reviews.length; i += UPSERT_CHUNK) {
        const chunk = reviews.slice(i, i + UPSERT_CHUNK);
        await prisma.$transaction(
          chunk.map((review) => {
            // Deliberately excludes isHidden / isPinned: syncing must never undo moderation.
            const data = {
              provider: fetched.provider,
              authorName: review.authorName,
              rating: review.rating,
              text: review.text,
              publishedAt: review.publishedAt ? new Date(review.publishedAt) : null,
              replyText: review.reply?.text ?? null,
              repliedAt: review.reply?.repliedAt ? new Date(review.reply.repliedAt) : null,
            };
            return prisma.externalReview.upsert({
              where: { locationId_id: { locationId, id: review.id } },
              create: { locationId, id: review.id, ...data },
              update: data,
            });
          }),
        );
      }

      // Remove reviews the provider no longer lists, but only when we saw the complete list.
      // An empty "complete" list is treated as suspect and never wipes the location.
      let pruned = 0;
      if (fetched.complete && reviews.length > 0) {
        const removed = await prisma.externalReview.deleteMany({
          where: { locationId, id: { notIn: reviews.map((r) => r.id) } },
        });
        pruned = removed.count;
      }

      // Upsert, not update: this must work even if the row was never created by acquireLock.
      const state = {
        provider: fetched.provider,
        averageRating: fetched.averageRating,
        totalReviewCount: fetched.totalReviewCount,
        lastSyncedAt: now,
        lastError: null,
        lockedUntil: null,
      };
      await prisma.externalReviewSyncState.upsert({
        where: { locationId },
        create: { locationId, ...state },
        update: state,
      });

      return { upserted: reviews.length, pruned };
    },

    async saveFailure(locationId, message, now) {
      const state = { lastError: message.slice(0, 500), lastAttemptAt: now, lockedUntil: null };
      await prisma.externalReviewSyncState.upsert({
        where: { locationId },
        create: { locationId, ...state },
        update: state,
      });
    },

    async listVisible(locationId, { limit, offset }: ListOptions) {
      const where = { locationId, isHidden: false };
      const [rows, total] = await Promise.all([
        prisma.externalReview.findMany({ where, orderBy: ORDER, skip: offset, take: limit }),
        prisma.externalReview.count({ where }),
      ]);
      return { total, reviews: rows.map(toReview) };
    },

    async listAll(locationId, { limit, offset }: ListOptions) {
      const [rows, total] = await Promise.all([
        prisma.externalReview.findMany({ where: { locationId }, orderBy: ORDER, skip: offset, take: limit }),
        prisma.externalReview.count({ where: { locationId } }),
      ]);
      return { total, reviews: rows.map(toManaged) };
    },

    async getReview(locationId, reviewId) {
      const row = await prisma.externalReview.findUnique({
        where: { locationId_id: { locationId, id: reviewId } },
      });
      return row ? toManaged(row) : null;
    },

    async setFlags(locationId, reviewId, flags) {
      const result = await prisma.externalReview.updateMany({
        where: { locationId, id: reviewId },
        data: {
          ...(flags.isHidden !== undefined ? { isHidden: flags.isHidden } : {}),
          ...(flags.isPinned !== undefined ? { isPinned: flags.isPinned } : {}),
        },
      });
      return result.count === 1;
    },

    async setReply(locationId, reviewId, reply: ReviewReply | null) {
      const result = await prisma.externalReview.updateMany({
        where: { locationId, id: reviewId },
        data: {
          replyText: reply?.text ?? null,
          repliedAt: reply?.repliedAt ? new Date(reply.repliedAt) : null,
        },
      });
      return result.count === 1;
    },

    async getCounts(locationId): Promise<ReviewCounts> {
      const [stored, hidden, pinned] = await Promise.all([
        prisma.externalReview.count({ where: { locationId } }),
        prisma.externalReview.count({ where: { locationId, isHidden: true } }),
        prisma.externalReview.count({ where: { locationId, isPinned: true } }),
      ]);
      return { stored, hidden, pinned };
    },
  };
}
