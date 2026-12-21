import { randomUUID } from "node:crypto";
import { Router } from "express";
import multer from "multer";
import { prisma } from "../database.js";
import { ApiError } from "../errors/ApiError.js";
import { requireAuth } from "../middleware/authentication.js";
import { ImageProcessingService } from "../services/application_services/ImageProcessingService.js";
import { imageMetadataValidationService } from "../services/application_services/ImageMetadataValidationService.js";
import { ObjectStorageService } from "../services/external_services/ObjectStorageService.js";

const imageContentTypes = {
  avif: "image/avif",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
} as const;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024, files: 1 },
});

const router = Router();
const imageProcessing = new ImageProcessingService();
const objectStorage = new ObjectStorageService();

router.use(requireAuth);

router.post("/inspect", upload.single("image"), async (request, response) => {
  const image = request.file;
  if (!image) throw new ApiError(400, "An image file is required");
  const { format } = await imageProcessing.getInputFormat(image.buffer);
  if (!format || !Object.hasOwn(imageContentTypes, format)) {
    throw new ApiError(415, "Only AVIF, JPEG, PNG, and WebP images are supported");
  }
  const verifiedMetadata = await imageMetadataValidationService.readImageMetadata(image.buffer);
  response.json({ verifiedMetadata });
});

router.post("/", upload.single("image"), async (request, response) => {
  const image = request.file;
  if (!image) throw new ApiError(400, "An image file is required");
  const imageMetadata = await imageProcessing.getInputFormat(image.buffer);
  const contentType = imageMetadata.format === "jpeg" ? imageContentTypes.jpeg
    : imageMetadata.format === "avif" ? imageContentTypes.avif
      : imageMetadata.format === "png" ? imageContentTypes.png
        : imageMetadata.format === "webp" ? imageContentTypes.webp
          : undefined;
  if (!contentType) throw new ApiError(415, "Only AVIF, JPEG, PNG, and WebP images are supported");

  const id = randomUUID();
  const originalKey = `originals/${request.user!.id}/${id}`;
  const displayKey = `posts/${request.user!.id}/${id}.webp`;
  const [verifiedMetadata, displayImage] = await Promise.all([
    imageMetadataValidationService.readImageMetadata(image.buffer),
    imageProcessing.createDisplayImage(image.buffer),
  ]);
  await objectStorage.putPrivateObject(originalKey, image.buffer, contentType);
  const imageUri = await objectStorage.putObject(
    displayKey,
    displayImage,
    "image/webp",
  );
  const asset = await prisma.imageAsset.create({
    data: {
      ownerId: request.user!.id,
      originalKey,
      displayKey,
      imageUri,
      metadata: {
        ...(verifiedMetadata.cameraMake === undefined ? {} : { cameraMake: verifiedMetadata.cameraMake }),
        ...(verifiedMetadata.cameraModel === undefined ? {} : { cameraModel: verifiedMetadata.cameraModel }),
        ...(verifiedMetadata.lensMake === undefined ? {} : { lensMake: verifiedMetadata.lensMake }),
        ...(verifiedMetadata.lensModel === undefined ? {} : { lensModel: verifiedMetadata.lensModel }),
        ...(verifiedMetadata.lensIdNumber === undefined ? {} : { lensIdNumber: verifiedMetadata.lensIdNumber }),
        ...(verifiedMetadata.focalLengthMm === undefined ? {} : { focalLengthMm: verifiedMetadata.focalLengthMm }),
        ...(verifiedMetadata.apertureFNumber === undefined ? {} : { apertureFNumber: verifiedMetadata.apertureFNumber }),
        ...(verifiedMetadata.iso === undefined ? {} : { iso: verifiedMetadata.iso }),
        ...(verifiedMetadata.shutterSeconds === undefined ? {} : { shutterSeconds: verifiedMetadata.shutterSeconds }),
      },
    },
    select: { id: true },
  });
  response.status(201).json({
    imageUri,
    imageAssetId: asset.id,
    verifiedMetadata,
  });
});

export default router;
