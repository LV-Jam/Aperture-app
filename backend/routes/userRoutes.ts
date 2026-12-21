import { Router, type Request } from "express";
import { z } from "zod";
import { prisma } from "../database.js";
import { ApiError } from "../errors/ApiError.js";
import { requireAuth } from "../middleware/authentication.js";
import { validateSchema } from "../middleware/validateSchema.js";
import { mergeCaptureGear } from "../services/application_services/UserGearService.js";

const profileSchema = z.object({
  avatarUri: z.string().optional(),
  name: z.string().trim().min(1).max(40),
  handle: z.string().trim().toLowerCase().min(3).max(20).regex(/^[a-z0-9._]+$/),
  bio: z.string().trim().max(150),
  level: z.enum(["Learner", "Hobbyist", "Pro"]),
  gear: z.string().trim().max(60),
  gearCameras: z.array(z.object({
    cameraMake: z.string().trim().max(80),
    cameraModel: z.string().trim().min(1).max(120),
  }).strict()).default([]),
  gearLenses: z.array(z.string().trim().min(1).max(160)).default([]),
}).strict();

const router = Router();
router.use(requireAuth);

function currentUserId(request: Request): string {
  if (!request.user) throw new ApiError(401, "Unauthorized");
  return request.user.id;
}

function routeParam(request: Request, name: string): string {
  const value = request.params[name];
  if (typeof value !== "string") throw new ApiError(400, "Invalid route parameter");
  return value;
}

function categoryFromDatabase(category: string): string {
  return category === "Fine_Art" ? "Fine art" : category;
}

function profileSelection() {
  return {
    id: true,
    email: true,
    name: true,
    handle: true,
    avatarUri: true,
    avatarColor: true,
    bio: true,
    level: true,
    gear: true,
    gearCameras: true,
    gearLenses: true,
    _count: { select: { followers: true, following: true, posts: true } },
  } as const;
}

function serializeUser(user: {
  id: string;
  email: string;
  name: string;
  handle: string;
  avatarUri: string | null;
  avatarColor: string;
  bio: string;
  level: string;
  gear: string;
  gearCameras: unknown;
  gearLenses: unknown;
  _count: { followers: number; following: number; posts: number };
}) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    handle: user.handle,
    avatarUri: user.avatarUri ?? undefined,
    avatarColor: user.avatarColor,
    bio: user.bio,
    level: user.level,
    gear: user.gear,
    gearCameras: user.gearCameras,
    gearLenses: user.gearLenses,
    followerCount: user._count.followers,
    followingCount: user._count.following,
    postCount: user._count.posts,
  };
}

router.get("/me/saved-posts", async (request, response) => {
  const savedPosts = await prisma.post.findMany({
    where: { savedBy: { some: { userId: currentUserId(request) } } },
    include: {
      author: { select: { id: true, name: true, handle: true, avatarUri: true, avatarColor: true } },
      _count: { select: { likes: true, comments: true } },
      imageAsset: { select: { metadata: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  response.json({
    posts: savedPosts.map((post) => ({
      ...post,
      category: categoryFromDatabase(post.category),
      verifiedMetadata: post.imageAsset?.metadata ?? {},
      baseLikeCount: post.baseLikeCount + post._count.likes,
      createdAt: post.createdAt.toISOString(),
    })),
  });
});

router.patch("/me", validateSchema(profileSchema), async (request, response) => {
  const { avatarUri, gearCameras, gearLenses, ...profile } = request.body as z.infer<typeof profileSchema>;
  const gear = mergeCaptureGear(gearCameras, gearLenses, {});
  const gearCamerasJson: Record<string, string>[] = gear.gearCameras.map((camera) => ({
    cameraMake: camera.cameraMake,
    cameraModel: camera.cameraModel,
  }));
  const user = await prisma.user.update({
    where: { id: currentUserId(request) },
    data: {
      ...profile,
      gearCameras: gearCamerasJson,
      gearLenses: gear.gearLenses,
      ...(avatarUri === undefined ? {} : { avatarUri: avatarUri || null }),
    },
    select: profileSelection(),
  });
  response.json({ user: serializeUser(user) });
});

router.get("/:userId/posts", async (request, response) => {
  const posts = await prisma.post.findMany({
    where: { authorId: routeParam(request, "userId") },
    include: {
      author: { select: { id: true, name: true, handle: true, avatarUri: true, avatarColor: true } },
      _count: { select: { likes: true, comments: true } },
      imageAsset: { select: { metadata: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  response.json({
    posts: posts.map((post) => ({
      ...post,
      category: categoryFromDatabase(post.category),
      verifiedMetadata: post.imageAsset?.metadata ?? {},
      baseLikeCount: post.baseLikeCount + post._count.likes,
      createdAt: post.createdAt.toISOString(),
    })),
  });
});

router.get("/:userId/follow", async (request, response) => {
  const followerId = currentUserId(request);
  const followeeId = routeParam(request, "userId");
  const followee = await prisma.user.findUnique({
    where: { id: followeeId },
    select: { id: true },
  });
  if (!followee) throw new ApiError(404, "User not found");

  const follow = await prisma.follow.findUnique({
    where: { followerId_followeeId: { followerId, followeeId } },
    select: { followerId: true },
  });
  response.json({ isFollowing: Boolean(follow) });
});

router.get("/:userId", async (request, response) => {
  const user = await prisma.user.findUnique({
    where: { id: routeParam(request, "userId") },
    select: profileSelection(),
  });
  if (!user) throw new ApiError(404, "User not found");
  response.json({ user: serializeUser(user) });
});

router.post("/:userId/follow", async (request, response) => {
  const followerId = currentUserId(request);
  const followeeId = routeParam(request, "userId");
  if (followerId === followeeId) throw new ApiError(400, "You cannot follow yourself");
  if (!(await prisma.user.findUnique({ where: { id: followeeId }, select: { id: true } }))) {
    throw new ApiError(404, "User not found");
  }
  await prisma.follow.upsert({
    where: { followerId_followeeId: { followerId, followeeId } },
    create: { followerId, followeeId },
    update: {},
  });
  response.status(204).end();
});

router.delete("/:userId/follow", async (request, response) => {
  await prisma.follow.deleteMany({
    where: { followerId: currentUserId(request), followeeId: routeParam(request, "userId") },
  });
  response.status(204).end();
});

export default router;
