import { errors } from "jose";
import type { RequestHandler } from "express";
import { prisma } from "../database.js";
import { AccessTokenService } from "../services/application_services/AccessTokenService.js";

const accessTokens = new AccessTokenService();

export const decodeAccessToken: RequestHandler = async (request, response, next) => {
  const authorization = request.get("authorization");
  if (!authorization) {
    next();
    return;
  }

  const match = /^Bearer ([^\s]+)$/i.exec(authorization);
  if (!match) {
    response.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const payload = await accessTokens.verifyAccessToken(match[1]!);
    if (!payload.sub || !payload.jti || typeof payload.exp !== "number") {
      response.status(401).json({ error: "Unauthorized" });
      return;
    }

    const [revokedToken, user] = await Promise.all([
      prisma.revokedToken.findUnique({ where: { jti: payload.jti } }),
      prisma.user.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          email: true,
          name: true,
          handle: true,
          avatarUri: true,
          avatarColor: true,
          bio: true,
          level: true,
          gear: true,
        },
      }),
    ]);

    if (revokedToken || !user) {
      response.status(401).json({ error: "Unauthorized" });
      return;
    }

    request.user = user;
    request.tokenJti = payload.jti;
    request.tokenExpiresAt = new Date(payload.exp * 1000);
    next();
  } catch (error) {
    if (error instanceof errors.JOSEError) {
      response.status(401).json({ error: "Unauthorized" });
      return;
    }
    next(error);
  }
};

export const requireAuth: RequestHandler = (request, response, next) => {
  if (!request.user) {
    response.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
};
