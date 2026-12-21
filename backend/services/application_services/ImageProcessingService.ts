import sharp from "sharp";
import { Environment } from "../../configuration/Environment.js";
import type { ImageCaptureMetadata } from "./ImageMetadataValidationService.js";

export class ImageProcessingService {
  async getInputFormat(image: Buffer): Promise<{ format?: string }> {
    const { format } = await sharp(image).metadata();
    return format ? { format } : {};
  }

  async createDisplayImage(image: Buffer, rotation = 0): Promise<Buffer> {
    const orientedImage = await this.orientImage(image, rotation);
    return sharp(orientedImage)
      .webp({ quality: Environment.IMAGE_WEBP_QUALITY })
      .toBuffer();
  }

  async processImage(
    image: Buffer,
    authorName: string,
    metadata: ImageCaptureMetadata,
    rotation = 0,
  ): Promise<Buffer> {
    if (authorName.trim().length === 0) {
      throw new Error("Image author name must not be empty");
    }

    const orientedImage = await this.orientImage(image, rotation);
    const { data: imageData, info } = await sharp(orientedImage).toBuffer({ resolveWithObject: true });

    const watermarkLines = [`Author: ${authorName}`];
    if (metadata.cameraModel) {
      watermarkLines.push(`Camera: ${metadata.cameraModel}`);
    }
    const lensIdNumber = metadata.lensIdNumber ?? metadata.lensModel;
    if (lensIdNumber) {
      watermarkLines.push(`Lens: ${lensIdNumber}`);
    }
    const exposureSettings = [
      metadata.iso === undefined ? undefined : `ISO ${metadata.iso}`,
      metadata.shutterSeconds === undefined
        ? undefined
        : this.formatShutterSpeed(metadata.shutterSeconds),
      metadata.apertureFNumber === undefined
        ? undefined
        : `f/${this.formatNumber(metadata.apertureFNumber)}`,
    ].filter((setting): setting is string => setting !== undefined);
    if (exposureSettings.length > 0) {
      watermarkLines.push(`Exposure: ${exposureSettings.join(" · ")}`);
    }

    const shortSide = Math.min(info.width, info.height);
    const fontSize = Math.max(8, Math.min(112, Math.round(shortSide * 0.05)));
    const margin = Math.max(4, Math.round(shortSide * 0.04));
    const maxCharacters = Math.max(
      1,
      Math.floor((info.width - margin * 2) / (fontSize * 0.62)),
    );
    const wrappedLines = watermarkLines.flatMap((line) =>
      this.wrapLine(line, maxCharacters),
    );
    const lineHeight = Math.ceil(fontSize * 1.4);
    const blockHeight = wrappedLines.length * lineHeight;
    const firstBaseline = Math.max(
      fontSize,
      info.height - margin - blockHeight + lineHeight,
    );
    const textElements = wrappedLines
      .map((line, index) => {
        const y = firstBaseline + index * lineHeight;
        return `<text x="${margin}" y="${y}">${this.escapeXml(line)}</text>`;
      })
      .join("");

    const overlay = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${info.width}" height="${info.height}">` +
        `<g fill="#fff" fill-opacity="0.32" stroke="#000" stroke-opacity="0.38" ` +
        `stroke-width="1.5" paint-order="stroke" font-family="DejaVu Sans, Arial, sans-serif" ` +
        `font-size="${fontSize}" font-weight="600">${textElements}</g></svg>`,
    );

    return sharp(imageData)
      .composite([{ input: overlay }])
      .jpeg({ quality: 90 })
      .toBuffer();
  }

  private async orientImage(image: Buffer, rotation: number): Promise<Buffer> {
    if (![0, 90, 180, 270].includes(rotation)) {
      throw new Error("Image rotation must be a quarter turn");
    }

    const autoOriented = await sharp(image).rotate().toBuffer();
    return rotation === 0
      ? autoOriented
      : sharp(autoOriented).rotate(rotation).toBuffer();
  }

  private formatNumber(value: number): string {
    return Number(value.toFixed(2)).toString();
  }

  private formatShutterSpeed(seconds: number): string {
    if (seconds < 1) {
      const reciprocal = Math.round(1 / seconds);
      if (reciprocal > 0 && Math.abs(1 / reciprocal - seconds) <= seconds * 0.02) {
        return `1/${reciprocal} s`;
      }
    }
    return `${this.formatNumber(seconds)} s`;
  }

  private wrapLine(value: string, maxCharacters: number): string[] {
    const characters = Array.from(value);
    const lines: string[] = [];

    while (characters.length > maxCharacters) {
      let splitAt = maxCharacters;
      const lastSpace = characters.slice(0, maxCharacters).lastIndexOf(" ");

      if (lastSpace > 0) {
        splitAt = lastSpace;
      }

      lines.push(characters.splice(0, splitAt).join(""));
      while (characters[0] === " ") {
        characters.shift();
      }
    }

    lines.push(characters.join(""));
    return lines;
  }

  private escapeXml(value: string): string {
    return value
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&apos;");
  }
}
