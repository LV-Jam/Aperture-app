import { Router } from "express";
import { z } from "zod";
import { prisma } from "../database.js";
import { ApiError } from "../errors/ApiError.js";
import { requireAuth } from "../middleware/authentication.js";
import { validateSchema } from "../middleware/validateSchema.js";
import { AccessTokenService } from "../services/application_services/AccessTokenService.js";
import { OtpService } from "../services/application_services/OtpService.js";
import { PasswordService } from "../services/application_services/PasswordService.js";
import { EmailService, type OtpEmailPurpose } from "../services/external_services/EmailService.js";

const emailSchema = z.string().trim().toLowerCase().pipe(z.email());
const passwordSchema = z.string().min(6).max(128);
const signUpSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: z.string().trim().min(1).max(40),
  handle: z.string().trim().toLowerCase().min(3).max(20).regex(/^[a-z0-9._]+$/),
}).strict();
const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1),
}).strict();
const otpSchema = z.object({
  email: emailSchema,
  otp: z.string().regex(/^[A-Za-z0-9]{6}$/),
}).strict();
const resetRequestSchema = z.object({ email: emailSchema }).strict();
const resetConfirmSchema = otpSchema.extend({ newPassword: passwordSchema }).strict();
const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: passwordSchema,
}).strict();

const router = Router();
const passwords = new PasswordService();
const otpService = new OtpService();
const emailService = new EmailService();
const accessTokens = new AccessTokenService();

async function issueOtp(
  userId: string,
  email: string,
  purpose: "SIGN_IN" | "PASSWORD_RESET",
  emailPurpose: OtpEmailPurpose,
) {
  const issuedOtp = otpService.issueOtp();
  await prisma.otp.upsert({
    where: { userId_purpose: { userId, purpose } },
    create: {
      userId,
      purpose,
      codeHash: issuedOtp.codeHash,
      expiresAt: issuedOtp.expiresAt,
    },
    update: {
      codeHash: issuedOtp.codeHash,
      expiresAt: issuedOtp.expiresAt,
      createdAt: new Date(),
    },
  });

  try {
    await emailService.sendOtp(email, issuedOtp.code, emailPurpose);
  } catch (error) {
    await prisma.otp.deleteMany({
      where: { userId, purpose, codeHash: issuedOtp.codeHash },
    });
    throw error;
  }
}

async function consumeOtp(email: string, purpose: "SIGN_IN" | "PASSWORD_RESET", code: string) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new ApiError(401, "Invalid or expired code");

  const otp = await prisma.otp.findUnique({
    where: { userId_purpose: { userId: user.id, purpose } },
  });
  if (
    !otp ||
    otp.expiresAt <= new Date() ||
    !otpService.verifyCode(code, otp.codeHash)
  ) {
    throw new ApiError(401, "Invalid or expired code");
  }

  return { user, otp };
}

router.post("/sign-up", validateSchema(signUpSchema), async (request, response) => {
  const { email, password, name, handle } = request.body as z.infer<typeof signUpSchema>;
  const user = await prisma.user.create({
    data: { email, passwordHash: await passwords.hash(password), name, handle },
    select: { id: true, email: true, name: true, handle: true },
  });
  response.status(201).json({ user });
});

router.post("/sign-in", validateSchema(signInSchema), async (request, response) => {
  const { email, password } = request.body as z.infer<typeof signInSchema>;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await passwords.verify(password, user.passwordHash))) {
    throw new ApiError(401, "Invalid email or password");
  }

  await issueOtp(user.id, user.email, "SIGN_IN", "sign-in");
  response.status(200).json({ message: "A sign-in code has been sent to your email" });
});

router.post("/sign-in-otp", validateSchema(otpSchema), async (request, response) => {
  const { email, otp: code } = request.body as z.infer<typeof otpSchema>;
  const { user, otp } = await consumeOtp(email, "SIGN_IN", code);
  const consumed = await prisma.otp.deleteMany({
    where: {
      id: otp.id,
      codeHash: otp.codeHash,
      expiresAt: { gt: new Date() },
    },
  });
  if (consumed.count !== 1) throw new ApiError(401, "Invalid or expired code");

  const token = await accessTokens.createAccessToken(user.id);
  response.status(200).json({
    accessToken: token,
    tokenType: "Bearer",
    user: { id: user.id, email: user.email, name: user.name, handle: user.handle },
  });
});

router.post("/log-out", requireAuth, async (request, response) => {
  if (!request.tokenJti || !request.tokenExpiresAt) {
    throw new ApiError(401, "Unauthorized");
  }
  await prisma.revokedToken.upsert({
    where: { jti: request.tokenJti },
    create: { jti: request.tokenJti, expiresAt: request.tokenExpiresAt },
    update: { expiresAt: request.tokenExpiresAt },
  });
  response.status(204).end();
});

router.post("/reset-password", validateSchema(resetRequestSchema), async (request, response) => {
  const { email } = request.body as z.infer<typeof resetRequestSchema>;
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, email: true } });
  if (user) await issueOtp(user.id, user.email, "PASSWORD_RESET", "password-reset");
  response.status(200).json({
    message: "If an account exists for that email, a password reset code has been sent",
  });
});

router.post("/reset-password/confirm", validateSchema(resetConfirmSchema), async (request, response) => {
  const { email, otp: code, newPassword } = request.body as z.infer<typeof resetConfirmSchema>;
  const { user, otp } = await consumeOtp(email, "PASSWORD_RESET", code);
  await prisma.$transaction(async (transaction) => {
    const consumed = await transaction.otp.deleteMany({
      where: {
        id: otp.id,
        codeHash: otp.codeHash,
        expiresAt: { gt: new Date() },
      },
    });
    if (consumed.count !== 1) throw new ApiError(401, "Invalid or expired code");
    await transaction.user.update({
      where: { id: user.id },
      data: { passwordHash: await passwords.hash(newPassword) },
    });
    await transaction.otp.deleteMany({ where: { userId: user.id } });
  });
  response.status(204).end();
});

router.post(
  "/change-password",
  requireAuth,
  validateSchema(changePasswordSchema),
  async (request, response) => {
    const { currentPassword, newPassword } = request.body as z.infer<typeof changePasswordSchema>;
    const user = await prisma.user.findUnique({ where: { id: request.user!.id } });
    if (!user || !(await passwords.verify(currentPassword, user.passwordHash))) {
      throw new ApiError(401, "Current password is incorrect");
    }
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: await passwords.hash(newPassword) },
      }),
      prisma.otp.deleteMany({ where: { userId: user.id } }),
    ]);
    response.status(204).end();
  },
);

export default router;
