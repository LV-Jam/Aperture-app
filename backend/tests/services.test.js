import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";

const { parseEnvironment } = await import("../dist/configuration/Environment.js");
const { AccessTokenService } = await import(
  "../dist/services/application_services/AccessTokenService.js"
);
const { ImageProcessingService } = await import(
  "../dist/services/application_services/ImageProcessingService.js"
);
const { OtpService } = await import(
  "../dist/services/application_services/OtpService.js"
);
const { PasswordService } = await import(
  "../dist/services/application_services/PasswordService.js"
);
const { EmailService } = await import(
  "../dist/services/external_services/EmailService.js"
);
const { requireAuth } = await import("../dist/middleware/authentication.js");
const { decodeAccessToken } = await import("../dist/middleware/authentication.js");
const { validateSchema } = await import("../dist/middleware/validateSchema.js");
const { z } = await import("zod");
const { ObjectStorageService } = await import(
  "../dist/services/external_services/ObjectStorageService.js"
);

test("environment parsing applies defaults and rejects invalid required values", () => {
  const environment = parseEnvironment({
    DATABASE_URL: "postgresql://user:password@localhost:5432/aperture",
    JWT_ACCESS_TOKEN_SECRET: "a".repeat(32),
    OTP_HMAC_SECRET: "b".repeat(32),
    S3_ACCESS_KEY_ID: "test-access-key",
    S3_SECRET_ACCESS_KEY: "test-secret-key",
  });

  assert.equal(environment.PORT, 3000);
  assert.equal(environment.S3_BUCKET, "aperture-images");
  assert.equal(environment.IMAGE_WEBP_QUALITY, 82);
  assert.throws(() =>
    parseEnvironment({
      DATABASE_URL: "not-a-url",
      JWT_ACCESS_TOKEN_SECRET: "short",
      OTP_HMAC_SECRET: "b".repeat(32),
      S3_ACCESS_KEY_ID: "test-access-key",
      S3_SECRET_ACCESS_KEY: "test-secret-key",
    }),
  );
});

test("access tokens round-trip and reject invalid signatures", async () => {
  const service = new AccessTokenService();
  const token = await service.createAccessToken("user-123");

  assert.equal((await service.verifyAccessToken(token)).sub, "user-123");
  await assert.rejects(service.verifyAccessToken(`${token}invalid`));
});

test("OTP generates a six-character code and verifies its HMAC", async () => {
  let sentMessage;
  const service = new OtpService();
  const emailService = new EmailService({
    sendMail: async (message) => {
      sentMessage = message;
      return {};
    },
  });

  const issued = service.issueOtp();
  await emailService.sendOtp("person@example.com", issued.code, "sign-in");
  const code = sentMessage.text.match(/code is ([A-Za-z0-9]{6})/)[1];

  assert.match(code, /^[A-Za-z0-9]{6}$/);
  assert.equal(service.verifyCode(code, issued.codeHash), true);
  assert.equal(service.verifyCode(`${code}x`, issued.codeHash), false);
  assert.ok(issued.expiresAt.getTime() > Date.now());
});

test("password hashes verify only the original password", async () => {
  const service = new PasswordService();
  const hash = await service.hash("Aperture123");

  assert.equal(await service.verify("Aperture123", hash), true);
  assert.equal(await service.verify("incorrect", hash), false);
  assert.equal(await service.verify("Aperture123", "invalid"), false);
});

test("requireAuth rejects a request without a user", () => {
  let statusCode;
  let body;
  let continued = false;
  const response = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(value) {
      body = value;
      return this;
    },
  };

  requireAuth({ user: undefined }, response, () => {
    continued = true;
  });

  assert.equal(statusCode, 401);
  assert.deepEqual(body, { error: "Unauthorized" });
  assert.equal(continued, false);
});

test("decodeAccessToken rejects malformed bearer tokens", async () => {
  let statusCode;
  const response = {
    status(code) {
      statusCode = code;
      return this;
    },
    json() {
      return this;
    },
  };

  await decodeAccessToken({ get: () => "Bearer invalid" }, response, () => {
    assert.fail("Invalid token must not continue");
  });

  assert.equal(statusCode, 401);
});

test("validateSchema parses valid input and rejects unknown fields", () => {
  const middleware = validateSchema(z.object({ name: z.string().trim() }).strict());
  const request = { body: { name: "  Aperture  " } };
  let continued = false;

  middleware(request, {}, () => {
    continued = true;
  });

  assert.equal(continued, true);
  assert.deepEqual(request.body, { name: "Aperture" });

  let statusCode;
  const invalidRequest = { body: { name: "Aperture", extra: true } };
  middleware(invalidRequest, {
    status(code) {
      statusCode = code;
      return this;
    },
    json() {
      return this;
    },
  }, () => {
    assert.fail("Unknown fields must be rejected");
  });
  assert.equal(statusCode, 400);
});

test("image processing outputs watermarked WebP", async () => {
  const image = await sharp({
    create: {
      width: 160,
      height: 100,
      channels: 3,
      background: { r: 80, g: 120, b: 160 },
    },
  })
    .png()
    .toBuffer();

  const result = await new ImageProcessingService().processImage(
    image,
    "Aperture Author",
    { location: "<Test & studio>", capturedAt: "2026-12-20" },
  );
  const withoutWatermark = await sharp(image).webp({ quality: 82 }).toBuffer();
  const metadata = await sharp(result).metadata();

  assert.equal(metadata.format, "webp");
  assert.equal(metadata.width, 160);
  assert.equal(metadata.height, 100);
  assert.notDeepEqual(result, withoutWatermark);
});

test("storage initialization creates the bucket and applies public-read policy", async () => {
  const commands = [];
  const client = {
    async send(command) {
      commands.push(command);
      if (command.constructor.name === "HeadBucketCommand") {
        const error = new Error("bucket not found");
        error.name = "NotFound";
        error.$metadata = { httpStatusCode: 404 };
        throw error;
      }
    },
  };
  const service = new ObjectStorageService(client);

  await service.ensureBucketExistsAndIsPublic();

  assert.deepEqual(
    commands.map((command) => command.constructor.name),
    ["HeadBucketCommand", "CreateBucketCommand", "PutBucketPolicyCommand"],
  );
  const policy = JSON.parse(commands[2].input.Policy);
  assert.equal(policy.Statement[0].Action[0], "s3:GetObject");
  assert.equal(policy.Statement[0].Principal, "*");
});

test("storage initialization reapplies public-read policy to an existing bucket", async () => {
  const commands = [];
  const service = new ObjectStorageService({
    async send(command) {
      commands.push(command);
    },
  });

  await service.ensureBucketExistsAndIsPublic();

  assert.deepEqual(
    commands.map((command) => command.constructor.name),
    ["HeadBucketCommand", "PutBucketPolicyCommand"],
  );
});
