CREATE TABLE "ImageAsset" (
    "id" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "originalKey" TEXT NOT NULL,
    "displayKey" TEXT NOT NULL,
    "imageUri" TEXT NOT NULL,
    "metadata" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ImageAsset_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Post" ADD COLUMN "imageAssetId" TEXT;

CREATE UNIQUE INDEX "ImageAsset_originalKey_key" ON "ImageAsset"("originalKey");
CREATE UNIQUE INDEX "ImageAsset_displayKey_key" ON "ImageAsset"("displayKey");
CREATE INDEX "ImageAsset_ownerId_createdAt_idx" ON "ImageAsset"("ownerId", "createdAt");
CREATE UNIQUE INDEX "Post_imageAssetId_key" ON "Post"("imageAssetId");

ALTER TABLE "ImageAsset" ADD CONSTRAINT "ImageAsset_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Post" ADD CONSTRAINT "Post_imageAssetId_fkey" FOREIGN KEY ("imageAssetId") REFERENCES "ImageAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;
