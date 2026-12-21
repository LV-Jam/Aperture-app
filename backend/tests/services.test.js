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
const { ImageMetadataValidationService } = await import(
  "../dist/services/application_services/ImageMetadataValidationService.js"
);
const { formatLensSpecification } = await import(
  "../dist/services/application_services/ImageMetadataValidationService.js"
);
const { mergeCaptureGear } = await import(
  "../dist/services/application_services/UserGearService.js"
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
  assert.equal(environment.JWT_ACCESS_TOKEN_TTL_SECONDS, 3600);
  assert.equal(environment.S3_BUCKET, "aperture-images");
  assert.equal(environment.S3_ORIGINALS_BUCKET, "aperture-originals");
  assert.equal(environment.IMAGE_WEBP_QUALITY, 82);
  assert.throws(() =>
    parseEnvironment({
      DATABASE_URL: "postgresql://user:password@localhost:5432/aperture",
      JWT_ACCESS_TOKEN_SECRET: "a".repeat(32),
      OTP_HMAC_SECRET: "b".repeat(32),
      S3_ACCESS_KEY_ID: "test-access-key",
      S3_SECRET_ACCESS_KEY: "test-secret-key",
      S3_BUCKET: "aperture-images",
      S3_ORIGINALS_BUCKET: "aperture-images",
    }),
  );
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

  const payload = await service.verifyAccessToken(token);
  assert.equal(payload.sub, "user-123");
  assert.equal(payload.exp - payload.iat, 3600);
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

test("image processing separates clean WebP previews from watermarked JPEG downloads", async () => {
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

  const service = new ImageProcessingService();
  const result = await service.processImage(image, "Aperture Author", {
    cameraModel: "Sony A7 IV",
    focalLengthMm: 50,
    apertureFNumber: 2.8,
    iso: 400,
    shutterSeconds: 1 / 125,
  });
  const displayImage = await service.createDisplayImage(image);
  const withoutWatermark = await sharp(image).jpeg({ quality: 90 }).toBuffer();
  const cleanPreview = await sharp(image).webp({ quality: 82 }).toBuffer();
  const metadata = await sharp(result).metadata();

  assert.equal(metadata.format, "jpeg");
  assert.equal(metadata.width, 160);
  assert.equal(metadata.height, 100);
  assert.notDeepEqual(result, withoutWatermark);
  assert.deepEqual(displayImage, cleanPreview);
  const rotatedDownload = await service.processImage(image, "Aperture Author", {}, 90);
  const rotatedPreview = await service.createDisplayImage(image, 90);
  assert.deepEqual(
    (({ width, height }) => ({ width, height }))(await sharp(rotatedDownload).metadata()),
    { width: 100, height: 160 },
  );
  assert.deepEqual(
    (({ width, height }) => ({ width, height }))(await sharp(rotatedPreview).metadata()),
    { width: 100, height: 160 },
  );
});

test("image EXIF camera, lens, and exposure values are preserved when equipment is not cataloged", async () => {
  const source = await sharp({
    create: {
      width: 64,
      height: 64,
      channels: 3,
      background: { r: 80, g: 120, b: 160 },
    },
  })
    .jpeg()
    .withExif({
      IFD0: { Make: "Sony", Model: "A7 IV" },
      IFD2: {
        LensMake: "Sony",
        LensModel: "FE 50mm F1.8",
        FNumber: "2.8",
        ExposureTime: "0.008",
        ISOSpeedRatings: "400",
        FocalLength: "50",
      },
    })
    .toBuffer();
  const service = new ImageMetadataValidationService();

  assert.deepEqual(await service.readImageMetadata(source), {
    cameraMake: "Sony",
    cameraModel: "A7 IV",
    lensMake: "Sony",
    lensModel: "FE 50mm F1.8",
    lensIdNumber: "FE 50mm F1.8",
    focalLengthMm: 50,
    apertureFNumber: 2.8,
    iso: 400,
    shutterSeconds: 0.008,
  });
  const cleanPreview = await new ImageProcessingService().createDisplayImage(source);
  const processedDownload = await new ImageProcessingService().processImage(
    source,
    "Aperture Author",
    await service.readImageMetadata(source),
  );
  assert.equal((await sharp(cleanPreview).metadata()).exif, undefined);
  assert.equal((await sharp(processedDownload).metadata()).exif, undefined);
  assert.equal((await sharp(processedDownload).metadata()).format, "jpeg");

  const unrecognizedCamera = await sharp(source)
    .withExif({
      IFD0: { Make: "Unknown", Model: "Unknown Camera" },
      IFD2: {
        LensMake: "Sony",
        LensModel: "FE 50mm F1.8",
        FNumber: "2.8",
        ExposureTime: "0.008",
        ISOSpeedRatings: "400",
        FocalLength: "50",
      },
    })
    .toBuffer();
  assert.deepEqual(await service.readImageMetadata(unrecognizedCamera), {
    cameraMake: "Unknown",
    cameraModel: "Unknown Camera",
    lensMake: "Sony",
    lensModel: "FE 50mm F1.8",
    lensIdNumber: "FE 50mm F1.8",
    focalLengthMm: 50,
    apertureFNumber: 2.8,
    iso: 400,
    shutterSeconds: 0.008,
  });

  const unrecognizedLens = await sharp(source)
    .withExif({
      IFD0: { Make: "Sony", Model: "A7 IV" },
      IFD2: {
        LensMake: "Unknown",
        LensModel: "Unknown Lens",
        FNumber: "2.8",
        ExposureTime: "0.008",
        ISOSpeedRatings: "400",
        FocalLength: "50",
      },
    })
    .toBuffer();
  assert.deepEqual(await service.readImageMetadata(unrecognizedLens), {
    cameraMake: "Sony",
    cameraModel: "A7 IV",
    lensMake: "Unknown",
    lensModel: "Unknown Lens",
    lensIdNumber: "Unknown Lens",
    focalLengthMm: 50,
    apertureFNumber: 2.8,
    iso: 400,
    shutterSeconds: 0.008,
  });

  const missingLensModel = await sharp(source)
    .withExif({
      IFD0: { Make: "Sony", Model: "A7 IV" },
      IFD2: {
        FNumber: "2.8",
        ExposureTime: "0.008",
        ISOSpeedRatings: "400",
        FocalLength: "50",
      },
    })
    .toBuffer();
  assert.deepEqual(await service.readImageMetadata(missingLensModel), {
    cameraMake: "Sony",
    cameraModel: "A7 IV",
    focalLengthMm: 50,
    apertureFNumber: 2.8,
    iso: 400,
    shutterSeconds: 0.008,
  });

  assert.equal(
    formatLensSpecification([18, 200, 3.5, 5.6]),
    "18-200mm f/3.5-5.6",
  );
  assert.equal(formatLensSpecification([50, 50, 1.8, 1.8]), "50mm f/1.8");
  assert.equal(formatLensSpecification([18, 0, 3.5, 5.6]), undefined);
});

test("camera and lens suggestions are filtered by manufacturer and compatible mount", () => {
  const service = new ImageMetadataValidationService();
  const sonyCameras = service.getCameraModels("Sony");
  assert.ok(sonyCameras.some((camera) => camera.model === "A7 IV"));
  assert.ok(sonyCameras.every((camera) => camera.manufacturer === "Sony"));

  const compatibleLenses = service.getCompatibleLenses("Sony", "A7 IV");
  assert.ok(compatibleLenses.some((lens) =>
    lens.manufacturer === "Sony" &&
    lens.model.toLowerCase().replace(/[^a-z0-9]/g, "") === "fe50mmf18",
  ));
  assert.equal(
    service.canonicalizeEquipment("Sony", "A7 IV", "Sony", "FE 50mm F1.8")
      ?.lensModel?.toLowerCase().replace(/[^a-z0-9]/g, ""),
    "fe50mmf18",
  );
  assert.equal(
    service.canonicalizeEquipment("Sony", "A7 IV", "Canon", "EF 50mm f/1.8 STM"),
    null,
  );
});

test("profile gear keeps cameras and lenses unique across different camera-lens pairings", () => {
  const firstPost = mergeCaptureGear([], [], {
    cameraMake: "Nikon",
    cameraModel: "D3200",
    lensModel: "Nikon AF-S 58mm",
    lensIdNumber: "70mm",
  });
  const secondPost = mergeCaptureGear(firstPost.gearCameras, firstPost.gearLenses, {
    cameraMake: "Nikon",
    cameraModel: "D3200",
    lensModel: "Nikon AF-P 70-300mm",
    lensIdNumber: "70-300mm",
  });
  const thirdPost = mergeCaptureGear(secondPost.gearCameras, secondPost.gearLenses, {
    cameraMake: "Nikon",
    cameraModel: "D200",
    lensModel: "Nikon AF-S 58mm",
    lensIdNumber: "58mm",
  });

  assert.deepEqual(thirdPost.gearCameras, [
    { cameraMake: "Nikon", cameraModel: "D3200" },
    { cameraMake: "Nikon", cameraModel: "D200" },
  ]);
  assert.deepEqual(thirdPost.gearLenses, ["Nikon AF-S 58mm", "Nikon AF-P 70-300mm"]);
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
