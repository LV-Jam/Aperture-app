import sharp from "sharp";
import { Environment } from "../../configuration/Environment.js";

export type ImageMetadata = Record<string, string | number | boolean | null | undefined>;

export class ImageProcessingService {
  async processImage(
    image: Buffer,
    authorName: string,
    metadata: ImageMetadata,
  ): Promise<Buffer> {
    if (authorName.trim().length === 0) {
      throw new Error("Image author name must not be empty");
    }

    const { data: orientedImage, info } = await sharp(image)
      .rotate()
      .toBuffer({ resolveWithObject: true });

    const watermarkLines = [
      `Author: ${authorName}`,
      ...Object.entries(metadata)
        .filter(([, value]) => value !== undefined)
        .sort(([keyA], [keyB]) => keyA.localeCompare(keyB))
        .map(([key, value]) => `${key}: ${String(value)}`),
    ];

    const fontSize = Math.max(8, Math.min(32, Math.round(info.width * 0.025)));
    const margin = Math.max(4, Math.round(info.width * 0.025));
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

    return sharp(orientedImage)
      .composite([{ input: overlay }])
      .webp({ quality: Environment.IMAGE_WEBP_QUALITY })
      .toBuffer();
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
