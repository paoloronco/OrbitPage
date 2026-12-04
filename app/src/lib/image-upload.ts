import { isAllowedRasterImageFile } from "./media-validation";
import { visibleIconBounds } from './icon-image';

const MB = 1024 * 1024;

export const MAX_SOURCE_IMAGE_BYTES = 10 * MB;

const VARIANT_LIMITS = {
  icon: { maxDimension: 256, maxOutputBytes: 256 * 1024 },
  profile: { maxDimension: 512, maxOutputBytes: 512 * 1024 },
  cover: { maxDimension: 1600, maxOutputBytes: Math.floor(1.5 * MB) },
} as const;

export type ImageUploadVariant = keyof typeof VARIANT_LIMITS;

type ImageFileLike = Pick<File, "name" | "type" | "size">;

export function formatFileSize(bytes: number) {
  if (bytes >= MB) return `${Number((bytes / MB).toFixed(1))} MB`;
  return `${Math.ceil(bytes / 1024)} KB`;
}

export function imageSourceValidationError(file: ImageFileLike): string | null {
  if (!isAllowedRasterImageFile(file)) return "Unsupported image type. Use PNG, JPG, GIF, WebP, or AVIF.";
  if (file.size <= 0) return "The selected image is empty.";
  if (file.size > MAX_SOURCE_IMAGE_BYTES) {
    return `This image is ${formatFileSize(file.size)}. Choose a file up to ${formatFileSize(MAX_SOURCE_IMAGE_BYTES)}; OrbitPage optimizes it automatically.`;
  }
  return null;
}

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob((blob) => {
        resolve(blob?.type === type ? blob : null);
      }, type, quality);
    } catch {
      resolve(null);
    }
  });
}

function loadImage(file: File) {
  return new Promise<{ image: HTMLImageElement; objectUrl: string }>((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => resolve({ image, objectUrl });
    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("The selected image could not be decoded."));
    };
    image.src = objectUrl;
  });
}

const OUTPUT_EXTENSIONS = {
  "image/avif": "avif",
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
} as const;

type CanvasImageType = keyof typeof OUTPUT_EXTENSIONS;

function outputName(filename: string, type: CanvasImageType) {
  const base = filename.replace(/\.[^.]+$/, "").replace(/[^a-z0-9_-]+/gi, "-").replace(/^-+|-+$/g, "") || "image";
  return `${base.slice(0, 80)}.${OUTPUT_EXTENSIONS[type]}`;
}

export async function optimizeImageForUpload(file: File, variant: ImageUploadVariant): Promise<File> {
  const validationError = imageSourceValidationError(file);
  if (validationError) throw new Error(validationError);

  const limits = VARIANT_LIMITS[variant];
  if (file.type === "image/gif") {
    if (file.size > limits.maxOutputBytes) {
      throw new Error(`Animated GIFs cannot be compressed safely. Use one up to ${formatFileSize(limits.maxOutputBytes)}.`);
    }
    return file;
  }

  const { image, objectUrl } = await loadImage(file);
  try {
    if (!image.naturalWidth || !image.naturalHeight) throw new Error("The selected image has invalid dimensions.");
    if (image.naturalWidth * image.naturalHeight > 40_000_000) {
      throw new Error("The selected image has too many pixels. Resize it below 40 megapixels first.");
    }

    let source = { x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight };
    if (variant === 'icon') {
      const sample = document.createElement('canvas');
      const sampleScale = Math.min(1, 256 / Math.max(source.width, source.height));
      sample.width = Math.max(1, Math.round(source.width * sampleScale));
      sample.height = Math.max(1, Math.round(source.height * sampleScale));
      const context = sample.getContext('2d', { willReadFrequently: true });
      if (!context) throw new Error("This browser cannot optimize images.");
      // Sampling must not invent translucent pixels outside the artwork.
      context.imageSmoothingEnabled = false;
      context.drawImage(image, 0, 0, sample.width, sample.height);
      const bounds = visibleIconBounds(context.getImageData(0, 0, sample.width, sample.height).data, sample.width, sample.height);
      source = { x: bounds.x / sample.width * source.width, y: bounds.y / sample.height * source.height,
        width: bounds.width / sample.width * source.width, height: bounds.height / sample.height * source.height };
    }
    const baseScale = Math.min(1, limits.maxDimension / Math.max(source.width, source.height));
    const attempts = [
      { scale: 1, quality: 0.86 },
      { scale: 0.82, quality: 0.76 },
      { scale: 0.68, quality: 0.66 },
    ];
    const outputTypes: CanvasImageType[] = file.type === "image/jpeg"
      ? ["image/avif", "image/webp", "image/jpeg", "image/png"]
      : ["image/avif", "image/webp", "image/png", "image/jpeg"];

    for (const attempt of attempts) {
      const width = Math.max(1, Math.round(source.width * baseScale * attempt.scale));
      const height = Math.max(1, Math.round(source.height * baseScale * attempt.scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("This browser cannot optimize images.");
      context.drawImage(image, source.x, source.y, source.width, source.height, 0, 0, width, height);
      for (const type of outputTypes) {
        const blob = await canvasBlob(canvas, type, attempt.quality);
        if (blob && blob.size <= limits.maxOutputBytes) {
          return new File([blob], outputName(file.name, type), { type });
        }
      }
    }

    throw new Error(`The optimized image is still too large. Use a simpler image under ${formatFileSize(limits.maxOutputBytes)}.`);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
