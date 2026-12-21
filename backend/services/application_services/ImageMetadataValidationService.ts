import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import exifReader from "exif-reader";
import { parse as parseCsv } from "csv-parse/sync";
import { XMLParser } from "fast-xml-parser";
import sharp from "sharp";
import { z } from "zod";

export interface ImageCaptureMetadata {
  cameraMake?: string;
  cameraModel?: string;
  lensMake?: string;
  lensModel?: string;
  lensIdNumber?: string;
  focalLengthMm?: number;
  apertureFNumber?: number;
  iso?: number;
  shutterSeconds?: number;
}

export function formatLensSpecification(value: unknown): string | undefined {
  if (!Array.isArray(value) || value.length !== 4) return undefined;
  const [focalMin, focalMax, apertureWide, apertureTele] = value.map(numberValue);
  if (
    focalMin === undefined || focalMax === undefined ||
    apertureWide === undefined || apertureTele === undefined ||
    focalMin <= 0 || focalMax < focalMin ||
    apertureWide <= 0 || apertureTele <= 0
  ) return undefined;

  const format = (number: number) => Number(number.toFixed(1)).toString();
  const focalRange = focalMin === focalMax
    ? `${format(focalMin)}mm`
    : `${format(focalMin)}-${format(focalMax)}mm`;
  const apertureRange = apertureWide === apertureTele
    ? `f/${format(apertureWide)}`
    : `f/${format(apertureWide)}-${format(apertureTele)}`;
  return `${focalRange} ${apertureRange}`;
}

export interface CameraCatalogItem {
  manufacturer: string;
  model: string;
}

export interface LensCatalogItem {
  manufacturer: string;
  model: string;
}

const cameraRecordSchema = z.object({
  Brand: z.string(),
  Model: z.string(),
  "Also known as": z.string().nullable().optional(),
  ISO: z.string().nullable().optional(),
  "Max. shutter speed": z.string().nullable().optional(),
  "Min. shutter speed": z.string().nullable().optional(),
}).passthrough();

const lensDbRecordSchema = z.object({
  brand: z.string(),
  model: z.string(),
  mounts: z.array(z.string()),
  focalMin: z.number(),
  focalMax: z.number(),
  apertureMaxWide: z.number(),
  apertureMaxTele: z.number().nullable().optional(),
  apertureMin: z.number().nullable().optional(),
}).passthrough();

type LensDbRecord = z.infer<typeof lensDbRecordSchema>;
type CameraEntry = {
  make: string;
  model: string;
  aliases: string[];
};
type CameraMountEntry = {
  make: string;
  models: string[];
  mounts: string[];
};
type LensRange = {
  make: string;
  model: string;
  catalog: "lens-db" | "lensfun";
  focalMin?: number;
  focalMax?: number;
  apertureWideOpen?: number;
  apertureTeleOpen?: number;
  apertureClosed?: number;
  mounts: string[];
};

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  parseAttributeValue: true,
  trimValues: true,
});

function toRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

function asArray(value: unknown): unknown[] {
  return value === undefined ? [] : Array.isArray(value) ? value : [value];
}

function text(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim()) return value.trim();
  const record = toRecord(value);
  return record ? text(record["#text"]) : undefined;
}

function numberValue(value: unknown): number | undefined {
  const candidate = typeof value === "number"
    ? value
    : typeof value === "string"
      ? Number(value)
      : Number.NaN;
  return Number.isFinite(candidate) ? candidate : undefined;
}

function safeExifText(value: unknown, maxLength: number): string | undefined {
  const candidate = text(value);
  if (!candidate) return undefined;
  const sanitized = candidate.replace(/[\u0000-\u001f\u007f]/g, " ").trim().replace(/\s+/g, " ");
  return sanitized.slice(0, maxLength) || undefined;
}

function normalize(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function normalizeMake(value: string): string {
  return normalize(value.replace(
    /\b(corporation|corp|incorporated|inc|company|co|electronics|imaging|camera)\b/gi,
    "",
  ));
}

function cameraModelKey(value: string): string {
  return normalize(value)
    .replace(/^alpha/, "")
    .replace(/^a(?=\d)/, "");
}

function xmlRange(value: unknown): [number | undefined, number | undefined] {
  const record = toRecord(value);
  if (!record) return [undefined, undefined];
  const exact = numberValue(record["@_value"]);
  if (exact !== undefined) return [exact, exact];
  return [numberValue(record["@_min"]), numberValue(record["@_max"])];
}

export class ImageMetadataValidationService {
  private readonly cameras: CameraEntry[];
  private readonly cameraMounts: CameraMountEntry[];
  private readonly lenses: LensRange[];

  constructor(catalogRoot = join(process.cwd(), "data", "metadata-catalogs")) {
    const cameraData = JSON.parse(readFileSync(
      join(catalogRoot, "camera-database", "camera_data.json"),
      "utf8",
    )) as unknown;
    const cameraRecords = z.array(cameraRecordSchema).parse(cameraData);
    this.cameras = cameraRecords.map((record) => ({
      make: record.Brand,
      model: record.Model,
      aliases: record["Also known as"]?.split(/[;,|]/).map((alias) => alias.trim()).filter(Boolean) ?? [],
    }));

    const sensorCsv = readFileSync(
      join(catalogRoot, "openmvg", "sensor_database_detailed.csv"),
      "utf8",
    );
    const sensorRecords = parseCsv(sensorCsv, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    }) as Array<Record<string, string>>;
    this.cameras.push(...sensorRecords.flatMap((record) => {
      const make = record.CameraMaker;
      const model = record.CameraModel;
      return make && model ? [{ make, model, aliases: [] }] : [];
    }));
    this.cameraMounts = [];

    const lensData = JSON.parse(readFileSync(
      join(catalogRoot, "lens-db", "lenses.json"),
      "utf8",
    )) as unknown;
    const lensRecords = z.array(lensDbRecordSchema).parse(lensData);
    this.lenses = lensRecords.map((lens) => ({
      make: lens.brand,
      model: lens.model,
      catalog: "lens-db",
      focalMin: lens.focalMin,
      focalMax: lens.focalMax,
      apertureWideOpen: lens.apertureMaxWide,
      apertureTeleOpen: lens.apertureMaxTele ?? lens.apertureMaxWide,
      ...(lens.apertureMin == null ? {} : { apertureClosed: lens.apertureMin }),
      mounts: lens.mounts,
    }));

    const lensFunDirectory = join(catalogRoot, "lensfun", "db");
    for (const file of readdirSync(lensFunDirectory).filter((name) => name.endsWith(".xml"))) {
      const xml = readFileSync(join(lensFunDirectory, file), "utf8");
      const parsed = toRecord(xmlParser.parse(xml));
      const database = toRecord(parsed?.lensdatabase);
      for (const item of asArray(database?.camera)) {
        const camera = toRecord(item);
        const make = text(camera?.maker);
        const models = asArray(camera?.model)
          .map(text)
          .filter((model): model is string => model !== undefined);
        const mounts = asArray(camera?.mount)
          .map(text)
          .filter((mount): mount is string => mount !== undefined);
        if (!make || models.length === 0) continue;

        this.cameraMounts.push({ make, models, mounts });
        this.cameras.push({
          make,
          model: models[0]!,
          aliases: models.slice(1),
        });
      }

      for (const item of asArray(database?.lens)) {
        const lens = toRecord(item);
        const make = text(lens?.maker);
        const models = asArray(lens?.model)
          .map(text)
          .filter((model): model is string => model !== undefined);
        if (!make || models.length === 0) continue;

        const [focalMin, focalMax] = xmlRange(lens?.focal);
        const [apertureMin, apertureMax] = xmlRange(lens?.aperture);
        const mounts = asArray(lens?.mount)
          .map(text)
          .filter((mount): mount is string => mount !== undefined);
        for (const model of models) {
          this.lenses.push({
            make,
            model,
            catalog: "lensfun",
            ...(focalMin === undefined ? {} : { focalMin }),
            ...(focalMax === undefined ? {} : { focalMax }),
            ...(apertureMin === undefined ? {} : {
              apertureWideOpen: apertureMin,
              apertureTeleOpen: apertureMin,
            }),
            ...(apertureMax === undefined ? {} : { apertureClosed: apertureMax }),
            mounts,
          });
        }
      }
    }
  }

  getManufacturers(): string[] {
    return [...new Map(this.cameras.map((camera) => [normalizeMake(camera.make), camera.make])).values()]
      .sort((left, right) => left.localeCompare(right));
  }

  getCameraModels(manufacturer: string): CameraCatalogItem[] {
    const make = normalizeMake(manufacturer);
    return this.uniqueCameras(this.cameras
      .filter((camera) => normalizeMake(camera.make) === make)
      .map((camera) => ({ manufacturer: camera.make, model: camera.model })));
  }

  getCompatibleLenses(manufacturer: string, model: string): LensCatalogItem[] {
    const mounts = this.cameraMountsFor(manufacturer, model);
    if (mounts.size === 0) return [];

    return this.uniqueLenses(this.lenses
      .filter((lens) => lens.mounts.some((mount) => mounts.has(mount)))
      .map((lens) => ({ manufacturer: lens.make, model: lens.model })));
  }

  canonicalizeEquipment(
    manufacturer: string,
    model: string,
    lensManufacturer: string,
    lensModel: string,
  ): ImageCaptureMetadata | null {
    const camera = this.getCameraModels(manufacturer).find((candidate) =>
      normalize(candidate.model) === normalize(model),
    );
    if (!camera) return null;

    const canonical: ImageCaptureMetadata = {
      cameraMake: camera.manufacturer,
      cameraModel: camera.model,
    };
    if (!lensManufacturer && !lensModel) return canonical;
    if (!lensManufacturer || !lensModel) return null;

    const lens = this.getCompatibleLenses(camera.manufacturer, camera.model).find((candidate) =>
      normalizeMake(candidate.manufacturer) === normalizeMake(lensManufacturer) &&
      normalize(candidate.model) === normalize(lensModel),
    );
    if (!lens) return null;
    canonical.lensMake = lens.manufacturer;
    canonical.lensModel = lens.model;
    return canonical;
  }

  async readImageMetadata(image: Buffer): Promise<ImageCaptureMetadata> {
    const { exif } = await sharp(image).metadata();
    if (!exif) return {};

    const metadata = exifReader(exif);
    const cameraMake = safeExifText(metadata.Image?.Make, 80);
    const cameraModel = safeExifText(
      metadata.Image?.Model ?? metadata.Image?.UniqueCameraModel,
      120,
    );
    const photo = metadata.Photo;
    const lensMake = safeExifText(photo?.LensMake, 80);
    const lensModel = safeExifText(photo?.LensModel, 160)
      ?? formatLensSpecification(photo?.LensSpecification);
    const rawLensId = toRecord(photo)?.LensIDNumber;
    const lensIdNumber = safeExifText(rawLensId, 160) ?? lensModel;
    const result: ImageCaptureMetadata = {
      ...(cameraMake ? { cameraMake } : {}),
      ...(cameraModel ? { cameraModel } : {}),
      ...(lensMake ? { lensMake } : {}),
      ...(lensModel ? { lensModel } : {}),
      ...(lensIdNumber ? { lensIdNumber } : {}),
    };
    const focalLengthMm = numberValue(photo?.FocalLength);
    if (focalLengthMm !== undefined && focalLengthMm > 0 && focalLengthMm <= 10_000) {
      result.focalLengthMm = focalLengthMm;
    }

    const apertureFNumber = numberValue(photo?.FNumber);
    if (apertureFNumber !== undefined && apertureFNumber >= 0.7 && apertureFNumber <= 128) {
      result.apertureFNumber = apertureFNumber;
    }

    const iso = numberValue(photo?.ISOSpeedRatings ?? photo?.ISOSpeed);
    if (iso !== undefined && Number.isInteger(iso) && iso >= 1 && iso <= 1_000_000) {
      result.iso = iso;
    }

    const exposureSeconds = numberValue(photo?.ExposureTime);
    if (exposureSeconds !== undefined && exposureSeconds > 0 && exposureSeconds <= 3600) {
      result.shutterSeconds = exposureSeconds;
    }

    return result;
  }

  private cameraAliases(manufacturer: string, model: string): Set<string> {
    const normalizedMake = normalizeMake(manufacturer);
    const normalizedModel = normalize(model);
    const selected = this.cameras.find((camera) =>
      normalizeMake(camera.make) === normalizedMake &&
      (normalize(camera.model) === normalizedModel ||
        camera.aliases.some((alias) => normalize(alias) === normalizedModel)),
    );
    return new Set([
      normalizedModel,
      cameraModelKey(model),
      ...(selected
        ? [
          normalize(selected.model),
          cameraModelKey(selected.model),
          ...selected.aliases.flatMap((alias) => [normalize(alias), cameraModelKey(alias)]),
        ]
        : []),
    ]);
  }

  private cameraMountsFor(manufacturer: string, model: string): Set<string> {
    const cameraAliases = this.cameraAliases(manufacturer, model);
    if (cameraAliases.size === 0) return new Set();
    return new Set(this.cameraMounts
      .filter((camera) =>
        normalizeMake(camera.make) === normalizeMake(manufacturer) &&
        camera.models.some((candidate) =>
          cameraAliases.has(normalize(candidate)) ||
          cameraAliases.has(cameraModelKey(candidate)),
        ),
      )
      .flatMap((camera) => camera.mounts));
  }

  private uniqueCameras(items: CameraCatalogItem[]): CameraCatalogItem[] {
    return [...new Map(items.map((item) => [
      `${normalizeMake(item.manufacturer)}:${normalize(item.model)}`,
      item,
    ])).values()].sort((left, right) => left.model.localeCompare(right.model));
  }

  private uniqueLenses(items: LensCatalogItem[]): LensCatalogItem[] {
    return [...new Map(items.map((item) => [
      `${normalizeMake(item.manufacturer)}:${normalize(item.model)}`,
      item,
    ])).values()].sort((left, right) => left.model.localeCompare(right.model));
  }

}

export const imageMetadataValidationService = new ImageMetadataValidationService();
