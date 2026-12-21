import { randomUUID } from "node:crypto";
import { Router, type Request } from "express";
import { z } from "zod";
import { prisma } from "../database.js";
import { PostCategory } from "../generated/prisma/enums.js";
import { ApiError } from "../errors/ApiError.js";
import { requireAuth } from "../middleware/authentication.js";
import { validateSchema } from "../middleware/validateSchema.js";
import { ImageProcessingService } from "../services/application_services/ImageProcessingService.js";
import type { ImageCaptureMetadata } from "../services/application_services/ImageMetadataValidationService.js";
import { mergeCaptureGear } from "../services/application_services/UserGearService.js";
import { ObjectStorageService } from "../services/external_services/ObjectStorageService.js";

const categories = [
  "Abstract",
  "Aerial",
  "Architecture",
  "Astrophotography",
  "Documentary",
  "Event",
  "Fashion",
  "Fine art",
  "Food",
  "Landscape",
  "Macro",
  "Nature",
  "Portrait",
  "Product",
  "Sports",
  "Street",
  "Travel",
  "Underwater",
  "Wildlife",
  "Night",
] as const;
type ApiCategory = (typeof categories)[number];
const cameraGearSchema = z.object({
  cameraMake: z.string().trim().max(80),
  cameraModel: z.string().trim().min(1).max(120),
}).strict();
const lensGearSchema = z.string().trim().min(1).max(160);
const postShape = z.object({
  imageUri: z.string().min(1),
  imageAssetId: z.string().min(1).optional(),
  title: z.string().trim().min(1).max(60),
  description: z.string().trim().max(500),
  category: z.enum(categories),
  cameraMake: z.string().trim().max(80).default(""),
  cameraModel: z.string().trim().max(120).default(""),
  lensMake: z.string().trim().max(80).default(""),
  lensModel: z.string().trim().max(160).default(""),
  aspectRatio: z.number().finite().positive().max(10),
  rotation: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).default(0),
}).strict();
const postSchema = postShape;
const commentSchema = z.object({
  text: z.string().trim().min(1).max(300),
}).strict();
const updatePostSchema = postShape.partial().strict();

const router = Router();
router.use(requireAuth);
const imageProcessing = new ImageProcessingService();
const objectStorage = new ObjectStorageService();
const captureMetadataSchema = z.object({
  cameraMake: z.string().optional(),
  cameraModel: z.string().optional(),
  lensMake: z.string().optional(),
  lensModel: z.string().optional(),
  lensIdNumber: z.string().optional(),
  focalLengthMm: z.number().positive().optional(),
  apertureFNumber: z.number().positive().optional(),
  iso: z.number().int().positive().optional(),
  shutterSeconds: z.number().positive().optional(),
}).passthrough();

function categoryToDatabase(category: ApiCategory): PostCategory {
  return category === "Fine art" ? PostCategory.Fine_Art : category as PostCategory;
}

function categoryFromDatabase(category: string): string {
  return category === "Fine_Art" ? "Fine art" : category;
}

function cameraLabel(metadata: ImageCaptureMetadata): string {
  return metadata.cameraModel?.slice(0, 80) ?? "";
}

function toJsonMetadata(metadata: ImageCaptureMetadata): Record<string, string | number> {
  const result: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (typeof value === "string" || typeof value === "number") result[key] = value;
  }
  return result;
}

function mergeCaptureMetadata(
  imageMetadata: ImageCaptureMetadata,
  selection: { cameraMake?: string; cameraModel?: string; lensMake?: string; lensModel?: string },
): ImageCaptureMetadata {
  return {
    ...imageMetadata,
    ...(selection.cameraMake ? { cameraMake: selection.cameraMake } : {}),
    ...(selection.cameraModel ? { cameraModel: selection.cameraModel } : {}),
    ...(selection.lensMake ? { lensMake: selection.lensMake } : {}),
    ...(selection.lensModel
      ? { lensModel: selection.lensModel, lensIdNumber: selection.lensModel }
      : {}),
  };
}

function routeParam(request: Request, name: string): string {
  const value = request.params[name];
  if (typeof value !== "string") throw new ApiError(400, "Invalid route parameter");
  return value;
}

function cacheBustedImageUri(uri: string): string {
  const imageUrl = new URL(uri);
  imageUrl.searchParams.set("v", randomUUID());
  return imageUrl.toString();
}

function userId(request: Request): string {
  if (!request.user) throw new ApiError(401, "Unauthorized");
  return request.user.id;
}

function postSelection(currentUserId: string) {
  return {
    author: {
      select: {
        id: true,
        name: true,
        handle: true,
        avatarUri: true,
        avatarColor: true,
      },
    },
    _count: { select: { likes: true, comments: true } },
    likes: { where: { userId: currentUserId }, select: { userId: true } },
    savedBy: { where: { userId: currentUserId }, select: { userId: true } },
    imageAsset: { select: { metadata: true } },
  } as const;
}

function serializePost(post: {
  id: string;
  authorId: string;
  imageAssetId: string | null;
  title: string;
  description: string;
  imageUri: string;
  aspectRatio: number;
  category: string;
  camera: string;
  captureMetadata: unknown;
  rotation: number;
  imageAsset: { metadata: unknown } | null;
  createdAt: Date;
  baseLikeCount: number;
  author: { id: string; name: string; handle: string; avatarUri: string | null; avatarColor: string };
  _count: { likes: number; comments: number };
  likes: unknown[];
  savedBy: unknown[];
}) {
  return {
    id: post.id,
    authorId: post.authorId,
    imageAssetId: post.imageAssetId,
    title: post.title,
    description: post.description,
    imageUri: post.imageUri,
    aspectRatio: post.aspectRatio,
    category: categoryFromDatabase(post.category),
    camera: post.camera,
    captureMetadata: post.captureMetadata,
    rotation: post.rotation,
    verifiedMetadata: post.imageAsset?.metadata ?? {},
    createdAt: post.createdAt.toISOString(),
    baseLikeCount: post.baseLikeCount + post._count.likes,
    commentCount: post._count.comments,
    isLiked: post.likes.length > 0,
    isSaved: post.savedBy.length > 0,
    author: post.author,
  };
}

router.get("/", async (request, response) => {
  const currentUserId = userId(request);
  const filter = typeof request.query.filter === "string" ? request.query.filter : "All";
  const query = typeof request.query.q === "string" ? request.query.q.trim() : "";
  const allowedFilters = ["All", "Following", ...categories];
  if (!allowedFilters.includes(filter)) throw new ApiError(400, "Invalid feed filter");

  const following = await prisma.follow.findMany({
      where: { followerId: currentUserId },
      select: { followeeId: true },
    });
  const followedIds = following.map(({ followeeId }) => followeeId);
  const matchingCategories = categories.filter((category) =>
    category.toLowerCase().includes(query.toLowerCase()),
  );
  const posts = await prisma.post.findMany({
    where: {
      ...(filter === "Following" ? { authorId: { in: followedIds } } : {}),
      ...(categories.includes(filter as (typeof categories)[number])
        ? { category: categoryToDatabase(filter as ApiCategory) }
        : {}),
      ...(query
        ? {
          OR: [
            { title: { contains: query, mode: "insensitive" } },
            { description: { contains: query, mode: "insensitive" } },
            ...(matchingCategories.length > 0
              ? [{ category: { in: matchingCategories.map(categoryToDatabase) } }]
              : []),
            { camera: { contains: query, mode: "insensitive" } },
            { author: { name: { contains: query, mode: "insensitive" } } },
            { author: { handle: { contains: query, mode: "insensitive" } } },
          ],
        }
        : {}),
    },
    include: postSelection(currentUserId),
  });

  const now = Date.now();
  const rankedPosts = posts.map((post) => {
    const ageInDays = (now - post.createdAt.getTime()) / 86_400_000;
    const trendingScore = (post.baseLikeCount + post._count.likes + 1) *
      Math.pow(0.5, Math.max(ageInDays, 0) / 3);
    const score = followedIds.includes(post.authorId) ? trendingScore * 3 : trendingScore;
    return { post, score };
  });
  rankedPosts.sort((a, b) => b.score - a.score);
  response.json({ posts: rankedPosts.map(({ post }) => serializePost(post)) });
});

router.post("/", validateSchema(postSchema), async (request, response) => {
  const currentUserId = userId(request);
  if (!request.body.imageAssetId) throw new ApiError(400, "An uploaded image is required");
  const asset = await prisma.imageAsset.findFirst({
    where: {
      id: request.body.imageAssetId,
      ownerId: currentUserId,
      imageUri: request.body.imageUri,
    },
    select: { id: true, originalKey: true, displayKey: true, metadata: true },
  });
  if (!asset) throw new ApiError(400, "Uploaded image asset is invalid");

  const imageMetadata = captureMetadataSchema.parse(asset.metadata) as ImageCaptureMetadata;
  const captureMetadata = mergeCaptureMetadata(imageMetadata, request.body);
  const original = await objectStorage.getPrivateObject(asset.originalKey);
  const display = await imageProcessing.createDisplayImage(original, request.body.rotation);
  await objectStorage.putObject(asset.displayKey, display, "image/webp");

  const created = await prisma.$transaction(async (transaction) => {
    const post = await transaction.post.create({
      data: {
        authorId: currentUserId,
        imageUri: request.body.imageUri,
        imageAssetId: asset.id,
        title: request.body.title,
        description: request.body.description,
        category: categoryToDatabase(request.body.category),
        camera: cameraLabel(captureMetadata),
        captureMetadata: toJsonMetadata(captureMetadata),
        rotation: request.body.rotation,
        aspectRatio: request.body.aspectRatio,
      },
      include: postSelection(currentUserId),
    });

    let gearCameras: z.infer<typeof cameraGearSchema>[] | undefined;
    let gearLenses: string[] | undefined;
    if (captureMetadata.cameraModel || captureMetadata.lensIdNumber || captureMetadata.lensModel) {
      const user = await transaction.user.findUnique({
        where: { id: currentUserId },
        select: { gearCameras: true, gearLenses: true },
      });
      if (!user) throw new ApiError(404, "User not found");
      const currentGear = z.array(cameraGearSchema).parse(user.gearCameras);
      const currentLenses = z.array(lensGearSchema).parse(user.gearLenses);
      const mergedGear = mergeCaptureGear(currentGear, currentLenses, captureMetadata);
      gearCameras = mergedGear.gearCameras;
      gearLenses = mergedGear.gearLenses;
      if (mergedGear.changed) {
        const gearCamerasJson: Record<string, string>[] = gearCameras.map((camera) => ({
          cameraMake: camera.cameraMake,
          cameraModel: camera.cameraModel,
        }));
        await transaction.user.update({
          where: { id: currentUserId },
          data: { gearCameras: gearCamerasJson, gearLenses },
        });
      }
    }

    return { post, gearCameras, gearLenses };
  });
  response.status(201).json({
    post: serializePost(created.post),
    ...(created.gearCameras ? { gearCameras: created.gearCameras } : {}),
    ...(created.gearLenses ? { gearLenses: created.gearLenses } : {}),
  });
});

router.get("/:postId", async (request, response) => {
  const post = await prisma.post.findUnique({
    where: { id: routeParam(request, "postId") },
    include: postSelection(userId(request)),
  });
  if (!post) throw new ApiError(404, "Post not found");
  response.json({ post: serializePost(post) });
});

router.get("/:postId/download", async (request, response) => {
  const post = await prisma.post.findUnique({
    where: { id: routeParam(request, "postId") },
    include: {
      author: { select: { name: true } },
      imageAsset: { select: { originalKey: true, metadata: true } },
    },
  });
  if (!post) throw new ApiError(404, "Post not found");
  if (!post.imageAsset) throw new ApiError(404, "Original photo is no longer available");

  const metadata = captureMetadataSchema.parse(post.captureMetadata) as ImageCaptureMetadata;
  const original = await objectStorage.getPrivateObject(post.imageAsset.originalKey);
  const downloadedImage = await imageProcessing.processImage(
    original,
    post.author.name,
    metadata,
    post.rotation,
  );
  const filename = post.title
    .normalize("NFKD")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "aperture-photo";

  response
    .status(200)
    .type("image/jpeg")
    .setHeader("Content-Disposition", `attachment; filename="${filename}.jpg"`)
    .send(downloadedImage);
});

router.patch("/:postId", validateSchema(updatePostSchema), async (request, response) => {
  const currentUserId = userId(request);
  const existing = await prisma.post.findUnique({ where: { id: routeParam(request, "postId") } });
  if (!existing) throw new ApiError(404, "Post not found");
  if (existing.authorId !== currentUserId) throw new ApiError(403, "Forbidden");

  const imageChanged = request.body.imageUri !== undefined && request.body.imageUri !== existing.imageUri;
  const selectedAssetId = request.body.imageAssetId ?? existing.imageAssetId;
  let selectedImageUri = request.body.imageUri ?? existing.imageUri;
  if (imageChanged && request.body.imageAssetId === undefined) {
    throw new ApiError(400, "A new uploaded image asset is required when changing a photo");
  }
  const asset = selectedAssetId
    ? await prisma.imageAsset.findFirst({
      where: {
        id: selectedAssetId,
        ownerId: currentUserId,
        imageUri: selectedImageUri,
      },
      select: { id: true, originalKey: true, displayKey: true, imageUri: true, metadata: true },
    })
    : null;
  if (selectedAssetId && !asset) throw new ApiError(400, "Uploaded image asset is invalid");

  const rotation = request.body.rotation ?? existing.rotation;
  if (rotation !== existing.rotation && !asset) {
    throw new ApiError(400, "An original photo is required to rotate this image");
  }

  let captureMetadata = captureMetadataSchema.parse(existing.captureMetadata) as ImageCaptureMetadata;
  let camera = existing.camera;
  const equipmentWasSubmitted = ["cameraMake", "cameraModel", "lensMake", "lensModel"]
    .some((key) => Object.hasOwn(request.body, key));
  const assetChanged = selectedAssetId !== existing.imageAssetId;
  if (asset && (assetChanged || equipmentWasSubmitted)) {
    const verified = captureMetadataSchema.parse(asset.metadata) as ImageCaptureMetadata;
    const selectedEquipment = {
      cameraMake: request.body.cameraMake ?? (assetChanged ? "" : captureMetadata.cameraMake ?? ""),
      cameraModel: request.body.cameraModel ?? (assetChanged ? "" : captureMetadata.cameraModel ?? ""),
      lensMake: request.body.lensMake ?? (assetChanged ? "" : captureMetadata.lensMake ?? ""),
      lensModel: request.body.lensModel ?? (assetChanged ? "" : captureMetadata.lensModel ?? ""),
    };
    captureMetadata = mergeCaptureMetadata(verified, selectedEquipment);
    camera = cameraLabel(captureMetadata);
  }
  if (asset && (assetChanged || rotation !== existing.rotation)) {
    const original = await objectStorage.getPrivateObject(asset.originalKey);
    const display = await imageProcessing.createDisplayImage(original, rotation);
    await objectStorage.putObject(asset.displayKey, display, "image/webp");
    if (rotation !== existing.rotation) {
      selectedImageUri = cacheBustedImageUri(asset.imageUri);
    }
  }

  const updated = await prisma.$transaction(async (transaction) => {
    let gearCameras: z.infer<typeof cameraGearSchema>[] | undefined;
    let gearLenses: string[] | undefined;
    if (asset) {
      const user = await transaction.user.findUnique({
        where: { id: currentUserId },
        select: { gearCameras: true, gearLenses: true },
      });
      if (!user) throw new ApiError(404, "User not found");
      const currentGear = z.array(cameraGearSchema).parse(user.gearCameras);
      const currentLenses = z.array(lensGearSchema).parse(user.gearLenses);
      const mergedGear = mergeCaptureGear(currentGear, currentLenses, captureMetadata);
      gearCameras = mergedGear.gearCameras;
      gearLenses = mergedGear.gearLenses;
      if (mergedGear.changed) {
        await transaction.user.update({
          where: { id: currentUserId },
          data: {
            gearCameras: gearCameras.map((item) => ({
              cameraMake: item.cameraMake,
              cameraModel: item.cameraModel,
            })),
            gearLenses,
          },
        });
      }
      if (selectedImageUri !== asset.imageUri) {
        await transaction.imageAsset.update({
          where: { id: asset.id },
          data: { imageUri: selectedImageUri },
        });
      }
    }

    const post = await transaction.post.update({
      where: { id: existing.id },
      data: {
        ...(request.body.title === undefined ? {} : { title: request.body.title }),
        ...(request.body.description === undefined ? {} : { description: request.body.description }),
        ...(request.body.category === undefined ? {} : { category: categoryToDatabase(request.body.category) }),
        ...(request.body.aspectRatio === undefined ? {} : { aspectRatio: request.body.aspectRatio }),
        imageUri: selectedImageUri,
        imageAssetId: selectedAssetId,
        captureMetadata: toJsonMetadata(captureMetadata),
        camera,
        rotation,
      },
      include: postSelection(currentUserId),
    });
    return { post, gearCameras, gearLenses };
  });
  response.json({
    post: serializePost(updated.post),
    ...(updated.gearCameras ? { gearCameras: updated.gearCameras } : {}),
    ...(updated.gearLenses ? { gearLenses: updated.gearLenses } : {}),
  });
});

router.delete("/:postId", async (request, response) => {
  const currentUserId = userId(request);
  const post = await prisma.post.findUnique({ where: { id: routeParam(request, "postId") } });
  if (!post) throw new ApiError(404, "Post not found");
  if (post.authorId !== currentUserId) throw new ApiError(403, "Forbidden");
  await prisma.post.delete({ where: { id: post.id } });
  response.status(204).end();
});

router.post("/:postId/like", async (request, response) => {
  const currentUserId = userId(request);
  const postId = routeParam(request, "postId");
  if (!(await prisma.post.findUnique({ where: { id: postId }, select: { id: true } }))) {
    throw new ApiError(404, "Post not found");
  }
  await prisma.like.upsert({
    where: { userId_postId: { userId: currentUserId, postId } },
    create: { userId: currentUserId, postId },
    update: {},
  });
  response.status(204).end();
});

router.delete("/:postId/like", async (request, response) => {
  await prisma.like.deleteMany({
    where: { userId: userId(request), postId: routeParam(request, "postId") },
  });
  response.status(204).end();
});

router.post("/:postId/save", async (request, response) => {
  const currentUserId = userId(request);
  const postId = routeParam(request, "postId");
  if (!(await prisma.post.findUnique({ where: { id: postId }, select: { id: true } }))) {
    throw new ApiError(404, "Post not found");
  }
  await prisma.savedPost.upsert({
    where: { userId_postId: { userId: currentUserId, postId } },
    create: { userId: currentUserId, postId },
    update: {},
  });
  response.status(204).end();
});

router.delete("/:postId/save", async (request, response) => {
  await prisma.savedPost.deleteMany({
    where: { userId: userId(request), postId: routeParam(request, "postId") },
  });
  response.status(204).end();
});

router.get("/:postId/comments", async (request, response) => {
  const comments = await prisma.comment.findMany({
    where: { postId: routeParam(request, "postId") },
    orderBy: { createdAt: "asc" },
    include: {
      author: { select: { id: true, name: true, handle: true, avatarUri: true, avatarColor: true } },
    },
  });
  response.json({
    comments: comments.map((comment) => ({ ...comment, createdAt: comment.createdAt.toISOString() })),
  });
});

router.post(
  "/:postId/comments",
  validateSchema(commentSchema),
  async (request, response) => {
    const postId = routeParam(request, "postId");
    if (!(await prisma.post.findUnique({ where: { id: postId }, select: { id: true } }))) {
      throw new ApiError(404, "Post not found");
    }
    const comment = await prisma.comment.create({
      data: {
        postId,
        authorId: userId(request),
        text: request.body.text,
      },
      include: {
        author: { select: { id: true, name: true, handle: true, avatarUri: true, avatarColor: true } },
      },
    });
    response.status(201).json({
      comment: { ...comment, createdAt: comment.createdAt.toISOString() },
    });
  },
);

router.delete("/:postId/comments/:commentId", async (request, response) => {
  const comment = await prisma.comment.findUnique({ where: { id: routeParam(request, "commentId") } });
  if (!comment || comment.postId !== routeParam(request, "postId")) {
    throw new ApiError(404, "Comment not found");
  }
  if (comment.authorId !== userId(request)) throw new ApiError(403, "Forbidden");
  await prisma.comment.delete({ where: { id: comment.id } });
  response.status(204).end();
});

export default router;
