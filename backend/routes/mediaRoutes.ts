import { randomUUID } from "node:crypto";
import { Router } from "express";
import multer from "multer";
import { ApiError } from "../errors/ApiError.js";
import { requireAuth } from "../middleware/authentication.js";
import { ImageProcessingService } from "../services/application_services/ImageProcessingService.js";
import { ObjectStorageService } from "../services/external_services/ObjectStorageService.js";

const acceptedImageTypes = new Set([
  "image/avif",
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024, files: 1 },
});

const router = Router();
const imageProcessing = new ImageProcessingService();
const objectStorage = new ObjectStorageService();

router.use(requireAuth);

router.post("/", upload.single("image"), async (request, response) => {
  const image = request.file;
  if (!image) throw new ApiError(400, "An image file is required");
  if (!acceptedImageTypes.has(image.mimetype)) {
    throw new ApiError(415, "Only AVIF, JPEG, PNG, and WebP images are supported");
  }

  const processedImage = await imageProcessing.processImage(image.buffer, request.user!.name, {});
  const imageUri = await objectStorage.putObject(
    `posts/${request.user!.id}/${randomUUID()}.webp`,
    processedImage,
    "image/webp",
  );
  response.status(201).json({ imageUri });
});

export default router;
