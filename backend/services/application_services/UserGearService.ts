import type { ImageCaptureMetadata } from "./ImageMetadataValidationService.js";

export interface ProfileCameraGear {
  cameraMake: string;
  cameraModel: string;
}

export interface ProfileGear {
  gearCameras: ProfileCameraGear[];
  gearLenses: string[];
  changed: boolean;
}

function normalized(value: string): string {
  return value.trim().normalize("NFKC").toLocaleLowerCase();
}

export function mergeCaptureGear(
  currentCameras: ProfileCameraGear[],
  currentLenses: string[],
  metadata: ImageCaptureMetadata,
): ProfileGear {
  const gearCameras: ProfileCameraGear[] = [];
  const seenCameras = new Set<string>();
  for (const camera of currentCameras) {
    const key = normalized(camera.cameraModel);
    if (key && !seenCameras.has(key)) {
      seenCameras.add(key);
      gearCameras.push(camera);
    }
  }

  const gearLenses: string[] = [];
  const seenLenses = new Set<string>();
  for (const lens of currentLenses) {
    const key = normalized(lens);
    if (key && !seenLenses.has(key)) {
      seenLenses.add(key);
      gearLenses.push(lens.trim());
    }
  }

  const cameraModel = metadata.cameraModel?.trim();
  if (cameraModel) {
    const key = normalized(cameraModel);
    if (!seenCameras.has(key)) {
      seenCameras.add(key);
      gearCameras.push({
        cameraMake: metadata.cameraMake?.trim() ?? "",
        cameraModel,
      });
    }
  }

  const lensIdNumber = metadata.lensIdNumber?.trim() || metadata.lensModel;
  if (lensIdNumber?.trim()) {
    const value = lensIdNumber.trim();
    const key = normalized(value);
    if (!seenLenses.has(key)) {
      seenLenses.add(key);
      gearLenses.push(value);
    }
  }

  return {
    gearCameras,
    gearLenses,
    changed: JSON.stringify(gearCameras) !== JSON.stringify(currentCameras) ||
      JSON.stringify(gearLenses) !== JSON.stringify(currentLenses),
  };
}
