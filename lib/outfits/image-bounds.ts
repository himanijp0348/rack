'use client';

export interface NormalizedVisibleBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
}

export interface GarmentAlphaMask {
  width: number;
  height: number;
  data: Uint8Array;
}

export interface GarmentImageMetrics {
  aspectRatio: number;
  visibleBounds: NormalizedVisibleBounds;
  alphaMask?: GarmentAlphaMask;
  hasTransparency?: boolean;
  hasWhiteStudioBg?: boolean;
}

export const FULL_FRAME_BOUNDS: NormalizedVisibleBounds = {
  minX: 0,
  maxX: 1,
  minY: 0,
  maxY: 1,
  width: 1,
  height: 1,
  centerX: 0.5,
  centerY: 0.5,
};

const ALPHA_THRESHOLD = 22;
const MAX_ANALYSIS_DIM = 144;
const metricsCache = new Map<string, GarmentImageMetrics>();
const inflightMeasurements = new Map<string, Promise<GarmentImageMetrics | null>>();

function computeAlphaDataFromCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): {
  visibleBounds: NormalizedVisibleBounds;
  alphaMask: GarmentAlphaMask;
  hasTransparency: boolean;
  hasWhiteStudioBg: boolean;
} {
  const { data } = ctx.getImageData(0, 0, width, height);
  const alphaBytes = new Uint8Array(width * height);

  let minPxX = width;
  let maxPxX = -1;
  let minPxY = height;
  let maxPxY = -1;
  let transparentCount = 0;
  let borderSamples = 0;
  let brightWhiteBorderSamples = 0;

  for (let y = 0; y < height; y += 1) {
    const rowOffset = y * width * 4;
    const maskRowOffset = y * width;
    const isBorderY = y <= 1 || y >= height - 2;
    for (let x = 0; x < width; x += 1) {
      const idx = rowOffset + x * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const alpha = data[idx + 3];
      alphaBytes[maskRowOffset + x] = alpha;
      if (alpha < 245) {
        transparentCount += 1;
      }
      if ((isBorderY || x <= 1 || x >= width - 2) && alpha >= 245) {
        borderSamples += 1;
        if (r >= 235 && g >= 235 && b >= 235) {
          brightWhiteBorderSamples += 1;
        }
      }
      if (alpha >= ALPHA_THRESHOLD) {
        if (x < minPxX) minPxX = x;
        if (x > maxPxX) maxPxX = x;
        if (y < minPxY) minPxY = y;
        if (y > maxPxY) maxPxY = y;
      }
    }
  }

  const totalPixels = Math.max(1, width * height);
  const hasTransparency = transparentCount / totalPixels >= 0.04;
  const hasWhiteStudioBg =
    !hasTransparency && borderSamples > 0 && brightWhiteBorderSamples / borderSamples >= 0.7;

  const alphaMask: GarmentAlphaMask = {
    width,
    height,
    data: alphaBytes,
  };

  // Fallback to full frame if image is empty or trivially tiny noise
  if (maxPxX <= minPxX || maxPxY <= minPxY) {
    return {
      visibleBounds: FULL_FRAME_BOUNDS,
      alphaMask,
      hasTransparency,
      hasWhiteStudioBg,
    };
  }

  const minX = minPxX / width;
  const maxX = (maxPxX + 1) / width;
  const minY = minPxY / height;
  const maxY = (maxPxY + 1) / height;

  const visW = maxX - minX;
  const visH = maxY - minY;

  if (visW < 0.08 || visH < 0.08) {
    return {
      visibleBounds: FULL_FRAME_BOUNDS,
      alphaMask,
      hasTransparency,
      hasWhiteStudioBg,
    };
  }

  return {
    visibleBounds: {
      minX,
      maxX,
      minY,
      maxY,
      width: visW,
      height: visH,
      centerX: (minX + maxX) / 2,
      centerY: (minY + maxY) / 2,
    },
    alphaMask,
    hasTransparency,
    hasWhiteStudioBg,
  };
}

/**
 * Checks whether normalized image coordinates (u, v) in [0, 1] fall on an
 * opaque pixel of the garment mask (using a small radius for thin accessories).
 */
export function isMaskPointOpaque(
  mask: GarmentAlphaMask,
  u: number,
  v: number,
  radiusPx = 2
): boolean {
  if (u < 0 || u > 1 || v < 0 || v > 1) return false;

  const cx = Math.min(mask.width - 1, Math.max(0, Math.floor(u * mask.width)));
  const cy = Math.min(mask.height - 1, Math.max(0, Math.floor(v * mask.height)));

  const minX = Math.max(0, cx - radiusPx);
  const maxX = Math.min(mask.width - 1, cx + radiusPx);
  const minY = Math.max(0, cy - radiusPx);
  const maxY = Math.min(mask.height - 1, cy + radiusPx);

  for (let y = minY; y <= maxY; y += 1) {
    const rowOffset = y * mask.width;
    for (let x = minX; x <= maxX; x += 1) {
      if (mask.data[rowOffset + x] >= ALPHA_THRESHOLD) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Inspects a clothing image's alpha channel offscreen in the browser to compute
 * natural aspect ratio, tight visible-garment bounds, and a compact alpha mask
 * for transparent hit-testing without modifying stored image assets.
 */
export async function measureGarmentImageMetrics(
  imageUrl: string,
  cacheKey?: string
): Promise<GarmentImageMetrics | null> {
  if (typeof window === 'undefined' || !imageUrl) return null;

  const key = cacheKey || imageUrl;
  const cached = metricsCache.get(key);
  if (cached) return cached;

  const existing = inflightMeasurements.get(key);
  if (existing) return existing;

  const promise = (async (): Promise<GarmentImageMetrics | null> => {
    try {
      const response = await fetch(imageUrl, {
        mode: 'cors',
        credentials: 'omit',
      });
      if (!response.ok) return null;

      const blob = await response.blob();
      const bitmap = await createImageBitmap(blob);

      try {
        if (bitmap.width <= 0 || bitmap.height <= 0) return null;
        const naturalAspect = bitmap.width / bitmap.height;

        const scale = Math.min(1, MAX_ANALYSIS_DIM / Math.max(bitmap.width, bitmap.height));
        const targetW = Math.max(1, Math.round(bitmap.width * scale));
        const targetH = Math.max(1, Math.round(bitmap.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;

        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          const fallback: GarmentImageMetrics = {
            aspectRatio: naturalAspect,
            visibleBounds: FULL_FRAME_BOUNDS,
          };
          metricsCache.set(key, fallback);
          return fallback;
        }

        ctx.clearRect(0, 0, targetW, targetH);
        ctx.drawImage(bitmap, 0, 0, targetW, targetH);

        const { visibleBounds, alphaMask, hasTransparency, hasWhiteStudioBg } =
          computeAlphaDataFromCanvas(ctx, targetW, targetH);
        const result: GarmentImageMetrics = {
          aspectRatio: naturalAspect,
          visibleBounds,
          alphaMask,
          hasTransparency,
          hasWhiteStudioBg,
        };
        metricsCache.set(key, result);
        return result;
      } finally {
        bitmap.close();
      }
    } catch {
      return null;
    } finally {
      inflightMeasurements.delete(key);
    }
  })();

  inflightMeasurements.set(key, promise);
  return promise;
}
