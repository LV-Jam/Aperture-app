import { jwtVerify, SignJWT, type JWTPayload } from "jose";
import { randomUUID } from "node:crypto";
import { Environment } from "../../configuration/Environment.js";

const ACCESS_TOKEN_ISSUER = "aperture";
const ACCESS_TOKEN_AUDIENCE = "aperture";

export class AccessTokenService {
  private readonly signingKey = new TextEncoder().encode(
    Environment.JWT_ACCESS_TOKEN_SECRET,
  );

  async createAccessToken(subject: string): Promise<string> {
    if (subject.trim().length === 0) {
      throw new Error("Access token subject must not be empty");
    }

    return new SignJWT({})
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(subject)
      .setJti(randomUUID())
      .setIssuer(ACCESS_TOKEN_ISSUER)
      .setAudience(ACCESS_TOKEN_AUDIENCE)
      .setIssuedAt()
      .setExpirationTime(`${Environment.JWT_ACCESS_TOKEN_TTL_SECONDS}s`)
      .sign(this.signingKey);
  }

  async verifyAccessToken(token: string): Promise<JWTPayload> {
    const { payload } = await jwtVerify(token, this.signingKey, {
      algorithms: ["HS256"],
      issuer: ACCESS_TOKEN_ISSUER,
      audience: ACCESS_TOKEN_AUDIENCE,
    });

    if (!payload.sub) {
      throw new Error("Access token does not contain a subject");
    }

    return payload;
  }
}
