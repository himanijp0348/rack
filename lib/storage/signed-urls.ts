import type { WardrobeItem } from '@/types/clothing';

const DEFAULT_SIGNED_URL_TTL_SECONDS = 60 * 60;
const EXPIRY_SAFETY_BUFFER_MS = 5 * 60 * 1000;
const MAX_SERVER_CACHE_ENTRIES = 2000;

interface CachedSignedUrlEntry {
  signedUrl: string;
  expiresAtMs: number;
}

// Bounded, per-user in-memory warm cache (`${userId}\0${storagePath}`).
// Entries are only returned for paths owned by the authenticated user's DB query.
const serverSignedUrlCache = new Map<string, CachedSignedUrlEntry>();

function makeServerCacheKey(userId: string, storagePath: string): string {
  return `${userId}\0${storagePath}`;
}

export function extractSignedUrlExpiryMs(signedUrl: string, fallbackMs: number): number {
  try {
    const token = new URL(signedUrl).searchParams.get('token');
    if (!token) return fallbackMs;

    const parts = token.split('.');
    if (parts.length < 2) return fallbackMs;

    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const jsonText = Buffer.from(padded, 'base64').toString('utf8');
    const payload = JSON.parse(jsonText) as { exp?: unknown };

    if (typeof payload.exp === 'number' && Number.isFinite(payload.exp) && payload.exp > 0) {
      return payload.exp * 1000;
    }
  } catch {
    // Fall back to computed TTL when token parsing is unavailable
  }

  return fallbackMs;
}

function getValidServerCachedUrl(
  userId: string,
  storagePath: string,
  nowMs: number
): string | null {
  const key = makeServerCacheKey(userId, storagePath);
  const existing = serverSignedUrlCache.get(key);
  if (!existing) return null;

  if (existing.expiresAtMs - nowMs <= EXPIRY_SAFETY_BUFFER_MS) {
    serverSignedUrlCache.delete(key);
    return null;
  }

  // Refresh LRU recency order
  serverSignedUrlCache.delete(key);
  serverSignedUrlCache.set(key, existing);
  return existing.signedUrl;
}

function setServerCachedUrl(
  userId: string,
  storagePath: string,
  signedUrl: string,
  expiresAtMs: number
): void {
  const key = makeServerCacheKey(userId, storagePath);
  if (serverSignedUrlCache.has(key)) {
    serverSignedUrlCache.delete(key);
  } else if (serverSignedUrlCache.size >= MAX_SERVER_CACHE_ENTRIES) {
    const oldestKey = serverSignedUrlCache.keys().next().value;
    if (oldestKey !== undefined) {
      serverSignedUrlCache.delete(oldestKey);
    }
  }

  serverSignedUrlCache.set(key, { signedUrl, expiresAtMs });
}

/**
 * Generates signed URLs once for private `wardrobe-images` storage paths,
 * deduplicating paths and reusing valid per-user cached URLs with a 5-minute safety buffer.
 */
export async function createSignedWardrobeUrlMap(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  userId: string,
  items: Pick<WardrobeItem, 'image_url'>[]
): Promise<Record<string, string>> {
  const signedUrlMap: Record<string, string> = {};
  if (!userId) return signedUrlMap;

  const uniquePaths = Array.from(
    new Set(
      items
        .map((item) => (typeof item.image_url === 'string' ? item.image_url.trim() : ''))
        .filter(Boolean)
    )
  );

  if (uniquePaths.length === 0) {
    return signedUrlMap;
  }

  const nowMs = Date.now();
  const missingPaths: string[] = [];

  for (const path of uniquePaths) {
    const cached = getValidServerCachedUrl(userId, path, nowMs);
    if (cached) {
      signedUrlMap[path] = cached;
    } else {
      missingPaths.push(path);
    }
  }

  if (missingPaths.length === 0) {
    return signedUrlMap;
  }

  try {
    const fallbackExpiryMs = nowMs + DEFAULT_SIGNED_URL_TTL_SECONDS * 1000;
    const { data: signedUrlsData, error: signedUrlsError } = await supabase.storage
      .from('wardrobe-images')
      .createSignedUrls(missingPaths, DEFAULT_SIGNED_URL_TTL_SECONDS);

    if (!signedUrlsError && Array.isArray(signedUrlsData)) {
      for (const result of signedUrlsData) {
        if (result.signedUrl && result.path && !result.error) {
          const expiresAtMs = extractSignedUrlExpiryMs(result.signedUrl, fallbackExpiryMs);
          signedUrlMap[result.path] = result.signedUrl;
          setServerCachedUrl(userId, result.path, result.signedUrl, expiresAtMs);
        }
      }
    }
  } catch {
    // Return any cached URLs gracefully if signing fails transiently
  }

  return signedUrlMap;
}
