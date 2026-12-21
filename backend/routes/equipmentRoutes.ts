import { Router } from "express";
import { z } from "zod";
import { ApiError } from "../errors/ApiError.js";
import { requireAuth } from "../middleware/authentication.js";
import { imageMetadataValidationService } from "../services/application_services/ImageMetadataValidationService.js";

const router = Router();
router.use(requireAuth);

router.get("/manufacturers", (_request, response) => {
  response.json({ manufacturers: imageMetadataValidationService.getManufacturers() });
});

router.get("/cameras", (request, response) => {
  const query = z.object({ manufacturer: z.string().trim().min(1).max(80) }).safeParse(request.query);
  if (!query.success) throw new ApiError(400, "A camera manufacturer is required");
  response.json({
    cameras: imageMetadataValidationService.getCameraModels(query.data.manufacturer),
  });
});

router.get("/lenses", (request, response) => {
  const query = z.object({
    manufacturer: z.string().trim().min(1).max(80),
    model: z.string().trim().min(1).max(120),
  }).safeParse(request.query);
  if (!query.success) throw new ApiError(400, "A camera manufacturer and model are required");
  response.json({
    lenses: imageMetadataValidationService.getCompatibleLenses(
      query.data.manufacturer,
      query.data.model,
    ),
  });
});

export default router;
