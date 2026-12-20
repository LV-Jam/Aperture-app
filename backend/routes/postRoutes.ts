import { Router, type Request } from "express";
import { z } from "zod";
import { prisma } from "../database.js";
import { ApiError } from "../errors/ApiError.js";
import { requireAuth } from "../middleware/authentication.js";
import { validateSchema } from "../middleware/validateSchema.js";

const categories = ["Landscape", "Portrait", "Street", "Nature", "Architecture", "Night"] as const;
const postSchema = z.object({
  imageUri: z.string().min(1),
  title: z.string().trim().min(1).max(60),
  description: z.string().trim().max(500),
  category: z.enum(categories),
  camera: z.string().trim().max(80),
  aspectRatio: z.number().finite().positive().max(10),
}).strict();
const commentSchema = z.object({
  text: z.string().trim().min(1).max(300),
}).strict();
const updatePostSchema = postSchema.partial().strict();

const router = Router();
router.use(requireAuth);

function routeParam(request: Request, name: string): string {
  const value = request.params[name];
  if (typeof value !== "string") throw new ApiError(400, "Invalid route parameter");
  return value;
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
  } as const;
}

function serializePost(post: {
  id: string;
  authorId: string;
  title: string;
  description: string;
  imageUri: string;
  aspectRatio: number;
  category: string;
  camera: string;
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
    title: post.title,
    description: post.description,
    imageUri: post.imageUri,
    aspectRatio: post.aspectRatio,
    category: post.category,
    camera: post.camera,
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
        ? { category: filter as (typeof categories)[number] }
        : {}),
      ...(query
        ? {
          OR: [
            { title: { contains: query, mode: "insensitive" } },
            { description: { contains: query, mode: "insensitive" } },
            ...(matchingCategories.length > 0
              ? [{ category: { in: matchingCategories } }]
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
  const post = await prisma.post.create({
    data: { ...request.body, authorId: currentUserId },
    include: postSelection(currentUserId),
  });
  response.status(201).json({ post: serializePost(post) });
});

router.get("/:postId", async (request, response) => {
  const post = await prisma.post.findUnique({
    where: { id: routeParam(request, "postId") },
    include: postSelection(userId(request)),
  });
  if (!post) throw new ApiError(404, "Post not found");
  response.json({ post: serializePost(post) });
});

router.patch("/:postId", validateSchema(updatePostSchema), async (request, response) => {
  const currentUserId = userId(request);
  const existing = await prisma.post.findUnique({ where: { id: routeParam(request, "postId") } });
  if (!existing) throw new ApiError(404, "Post not found");
  if (existing.authorId !== currentUserId) throw new ApiError(403, "Forbidden");

  const post = await prisma.post.update({
    where: { id: existing.id },
    data: request.body,
    include: postSelection(currentUserId),
  });
  response.json({ post: serializePost(post) });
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
