-- Generalise Google-only review tables into provider-neutral, location-scoped ones.
-- Written as renames/alters (not drop + create) so any already synced rows are kept.

-- ExternalReview (was GoogleReview) -------------------------------------------------
ALTER TABLE "GoogleReview" RENAME TO "ExternalReview";
ALTER TABLE "ExternalReview" RENAME CONSTRAINT "GoogleReview_pkey" TO "ExternalReview_pkey";

-- Existing rows belong to the single location that existed before: "default".
ALTER TABLE "ExternalReview" ADD COLUMN "locationId" TEXT NOT NULL DEFAULT 'default';
ALTER TABLE "ExternalReview" ALTER COLUMN "locationId" DROP DEFAULT;

ALTER TABLE "ExternalReview" RENAME COLUMN "source" TO "provider";
UPDATE "ExternalReview" SET "provider" = 'google-business-profile' WHERE "provider" = 'business-profile';
UPDATE "ExternalReview" SET "provider" = 'google-places' WHERE "provider" = 'places';

ALTER TABLE "ExternalReview"
  ADD COLUMN "replyText" TEXT,
  ADD COLUMN "repliedAt" TIMESTAMP(3),
  ADD COLUMN "isHidden" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "isPinned" BOOLEAN NOT NULL DEFAULT false;

-- A review id is only unique within its location.
ALTER TABLE "ExternalReview" DROP CONSTRAINT "ExternalReview_pkey";
ALTER TABLE "ExternalReview" ADD CONSTRAINT "ExternalReview_pkey" PRIMARY KEY ("locationId", "id");

DROP INDEX "GoogleReview_publishedAt_idx";
CREATE INDEX "ExternalReview_locationId_publishedAt_idx" ON "ExternalReview"("locationId", "publishedAt");

-- ExternalReviewSyncState (was GoogleReviewSyncState) -------------------------------
ALTER TABLE "GoogleReviewSyncState" RENAME TO "ExternalReviewSyncState";
ALTER TABLE "ExternalReviewSyncState" RENAME CONSTRAINT "GoogleReviewSyncState_pkey" TO "ExternalReviewSyncState_pkey";

-- The old singleton row had id = 'default', which is exactly the default location id.
ALTER TABLE "ExternalReviewSyncState" RENAME COLUMN "id" TO "locationId";
ALTER TABLE "ExternalReviewSyncState" ALTER COLUMN "locationId" DROP DEFAULT;

ALTER TABLE "ExternalReviewSyncState" RENAME COLUMN "source" TO "provider";
UPDATE "ExternalReviewSyncState" SET "provider" = 'google-business-profile' WHERE "provider" = 'business-profile';
UPDATE "ExternalReviewSyncState" SET "provider" = 'google-places' WHERE "provider" = 'places';
