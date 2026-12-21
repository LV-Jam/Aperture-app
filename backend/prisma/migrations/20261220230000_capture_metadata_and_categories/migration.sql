ALTER TYPE "PostCategory" ADD VALUE 'Wildlife';
ALTER TYPE "PostCategory" ADD VALUE 'Documentary';
ALTER TYPE "PostCategory" ADD VALUE 'Sports';
ALTER TYPE "PostCategory" ADD VALUE 'Product';
ALTER TYPE "PostCategory" ADD VALUE 'Fashion';
ALTER TYPE "PostCategory" ADD VALUE 'Event';
ALTER TYPE "PostCategory" ADD VALUE 'Macro';
ALTER TYPE "PostCategory" ADD VALUE 'Travel';
ALTER TYPE "PostCategory" ADD VALUE 'Food';
ALTER TYPE "PostCategory" ADD VALUE 'Aerial';
ALTER TYPE "PostCategory" ADD VALUE 'Underwater';
ALTER TYPE "PostCategory" ADD VALUE 'Astrophotography';
ALTER TYPE "PostCategory" ADD VALUE 'Fine_Art';
ALTER TYPE "PostCategory" ADD VALUE 'Abstract';

ALTER TABLE "User"
ADD COLUMN "gearCameras" JSONB NOT NULL DEFAULT '[]';

ALTER TABLE "Post"
ADD COLUMN "captureMetadata" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN "rotation" INTEGER NOT NULL DEFAULT 0;
