import { config as loadDotEnv } from "dotenv";
import { z } from "zod";

loadDotEnv();

const httpUrlSchema = z
  .string()
  .url()
  .refine((value) => value.startsWith("http://") || value.startsWith("https://"), {
    message: "Must be an HTTP or HTTPS URL",
  });

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z
    .string()
    .url()
    .refine(
      (value) => value.startsWith("postgres://") || value.startsWith("postgresql://"),
      { message: "Must be a PostgreSQL connection URL" },
    ),
  JWT_ACCESS_TOKEN_SECRET: z.string().trim().min(32),
  JWT_ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(3600),
  OTP_HMAC_SECRET: z.string().trim().min(32),
  OTP_TTL_SECONDS: z.coerce.number().int().positive().default(600),
  SMTP_HOST: z.string().trim().min(1).default("localhost"),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
  SMTP_FROM: z.string().email().default("no-reply@aperture.local"),
  S3_ENDPOINT: httpUrlSchema.default("http://localhost:8333"),
  S3_PUBLIC_BASE_URL: httpUrlSchema.default("http://localhost:8333"),
  S3_REGION: z.string().trim().min(1).default("us-east-1"),
  S3_BUCKET: z
    .string()
    .min(3)
    .max(63)
    .regex(/^[a-z0-9][a-z0-9.-]*[a-z0-9]$/)
    .default("aperture-images"),
  S3_ORIGINALS_BUCKET: z
    .string()
    .min(3)
    .max(63)
    .regex(/^[a-z0-9][a-z0-9.-]*[a-z0-9]$/)
    .default("aperture-originals"),
  S3_ACCESS_KEY_ID: z.string().trim().min(1),
  S3_SECRET_ACCESS_KEY: z.string().trim().min(1),
  IMAGE_WEBP_QUALITY: z.coerce.number().int().min(1).max(100).default(82),
}).refine(
  (environment) => environment.S3_BUCKET !== environment.S3_ORIGINALS_BUCKET,
  {
    path: ["S3_ORIGINALS_BUCKET"],
    message: "Must differ from the public S3_BUCKET",
  },
);

export function parseEnvironment(environment: NodeJS.ProcessEnv = process.env) {
  const parsedEnvironment = environmentSchema.safeParse(environment);

  if (parsedEnvironment.success) {
    return parsedEnvironment.data;
  }

  const issues = parsedEnvironment.error.issues
    .map((issue) => `${issue.path.join(".") || "environment"}: ${issue.message}`)
    .join("\n");

  throw new Error(`Invalid environment configuration:\n${issues}`, {
    cause: parsedEnvironment.error,
  });
}

export const Environment = parseEnvironment();
export type EnvironmentConfig = typeof Environment;
