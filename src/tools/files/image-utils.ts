// Pure helpers for the in-browser image and image-to-PDF tools.
import { baseName } from './pdf-utils';

export type ImageFormat = 'jpeg' | 'png' | 'webp';

export interface Size {
  readonly width: number;
  readonly height: number;
}

export interface Placement extends Size {
  readonly x: number;
  readonly y: number;
}

/**
 * Scales width x height down to fit inside maxWidth x maxHeight, keeping the aspect ratio.
 * Never scales up. A null limit means no limit on that side.
 */
export function fitWithin(width: number, height: number, maxWidth: number | null, maxHeight: number | null): Size {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  const scaleW = maxWidth !== null && maxWidth > 0 ? maxWidth / width : 1;
  const scaleH = maxHeight !== null && maxHeight > 0 ? maxHeight / height : 1;
  const scale = Math.min(1, scaleW, scaleH);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** Centers an image inside a page with an even margin, scaling down only. Units are PDF points. */
export function placeOnPage(imageWidth: number, imageHeight: number, page: Size, margin: number): Placement {
  const boxWidth = Math.max(1, page.width - margin * 2);
  const boxHeight = Math.max(1, page.height - margin * 2);
  const scale = Math.min(1, boxWidth / imageWidth, boxHeight / imageHeight);
  const width = imageWidth * scale;
  const height = imageHeight * scale;
  return { x: (page.width - width) / 2, y: (page.height - height) / 2, width, height };
}

// PDF user space unit is 1/72 inch (ISO 32000-1:2008, section 8.3.2.3) and 1 inch is 25.4 mm.
export function mmToPoints(mm: number): number {
  return (mm / 25.4) * 72;
}

// A4 is 210 mm x 297 mm (ISO 216). https://www.iso.org/standard/36631.html
export const A4_PORTRAIT: Size = { width: mmToPoints(210), height: mmToPoints(297) };
export const A4_LANDSCAPE: Size = { width: A4_PORTRAIT.height, height: A4_PORTRAIT.width };

export function mimeFor(format: ImageFormat): string {
  return `image/${format}`;
}

export function extensionFor(mime: string): string {
  switch (mime) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/gif':
      return 'gif';
    case 'image/avif':
      return 'avif';
    default:
      return 'img';
  }
}

/** Resizing keeps PNG and WebP; everything else (JPEG, GIF, BMP, HEIC) becomes JPEG. */
export function resizeOutputFormat(inputMime: string): ImageFormat {
  if (inputMime === 'image/png') return 'png';
  if (inputMime === 'image/webp') return 'webp';
  return 'jpeg';
}

/** "photo.heic" + "resized" + "jpg" gives "photo-resized.jpg". */
export function outputImageName(sourceName: string, suffix: string, extension: string): string {
  return `${baseName(sourceName)}-${suffix}.${extension}`;
}

/** Parses a whole number above zero from a text field. Blank or invalid gives null. */
export function parsePositiveInt(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const number = Number(trimmed);
  return number > 0 && Number.isSafeInteger(number) ? number : null;
}
