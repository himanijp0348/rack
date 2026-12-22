'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

const DEFAULT_SIGNED_URL_TTL_MS = 60 * 60 * 1000;
const EXPIRY_SAFETY_BUFFER_MS = 5 * 60 * 1000;
const MAX_CLIENT_CACHE_ENTRIES = 1500;

interface ClientCachedSignedUrl {
  signedUrl: string;
  expiresAtMs: number;
}

// Strict in-memory client cache scoped by `${userId}\0${storagePath}`.
// Never persisted to localStorage or sessionStorage.
const clientSignedUrlCache = new Map<string, ClientCachedSignedUrl>();

function makeClientCacheKey(userId: string, storagePath: string): string {
  return `${userId}\0${storagePath}`;
}

function decodeBase64Url(base64Url: string): string | null {
  try {
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    return window.atob(padded);
  } catch {
    return null;
  }
}

function extractClientSignedUrlExpiryMs(signedUrl: string): number {
  const fallbackMs = Date.now() + DEFAULT_SIGNED_URL_TTL_MS;
  try {
    const token = new URL(signedUrl).searchParams.get('token');
    if (!token) return fallbackMs;

    const parts = token.split('.');
    if (parts.length < 2) return fallbackMs;

    const decoded = decodeBase64Url(parts[1]);
    if (!decoded) return fallbackMs;

    const payload = JSON.parse(decoded) as { exp?: unknown };
    if (typeof payload.exp === 'number' && Number.isFinite(payload.exp) && payload.exp > 0) {
      return payload.exp * 1000;
    }
  } catch {
    // Fall back to default TTL
  }

  return fallbackMs;
}

function isEntryFresh(entry: ClientCachedSignedUrl, nowMs: number): boolean {
  return entry.expiresAtMs - nowMs > EXPIRY_SAFETY_BUFFER_MS;
}

function readValidCachedUrls(
  userId: string,
  serverSignedUrlMap: Record<string, string>
): Record<string, string> {
  if (typeof window === 'undefined' || !userId) {
    return {};
  }

  const nowMs = Date.now();
  const reused: Record<string, string> = {};

  for (const path of Object.keys(serverSignedUrlMap)) {
    const key = makeClientCacheKey(userId, path);
    const entry = clientSignedUrlCache.get(key);
    if (entry && isEntryFresh(entry, nowMs)) {
      reused[path] = entry.signedUrl;
    }
  }

  return reused;
}

function storeCachedUrl(userId: string, storagePath: string, signedUrl: string): void {
  if (typeof window === 'undefined' || !userId || !storagePath || !signedUrl) return;

  const key = makeClientCacheKey(userId, storagePath);
  const nowMs = Date.now();
  const existing = clientSignedUrlCache.get(key);

  // Keep existing fresh URLs stable so <img src> does not churn across route changes
  if (existing && isEntryFresh(existing, nowMs)) {
    return;
  }

  if (clientSignedUrlCache.has(key)) {
    clientSignedUrlCache.delete(key);
  } else if (clientSignedUrlCache.size >= MAX_CLIENT_CACHE_ENTRIES) {
    const oldestKey = clientSignedUrlCache.keys().next().value;
    if (oldestKey !== undefined) {
      clientSignedUrlCache.delete(oldestKey);
    }
  }

  clientSignedUrlCache.set(key, {
    signedUrl,
    expiresAtMs: extractClientSignedUrlExpiryMs(signedUrl),
  });
}

export function setCachedSignedUrl(
  userId: string,
  storagePath: string,
  signedUrl: string
): void {
  if (typeof window === 'undefined' || !userId || !storagePath || !signedUrl) return;

  const key = makeClientCacheKey(userId, storagePath);
  if (clientSignedUrlCache.has(key)) {
    clientSignedUrlCache.delete(key);
  } else if (clientSignedUrlCache.size >= MAX_CLIENT_CACHE_ENTRIES) {
    const oldestKey = clientSignedUrlCache.keys().next().value;
    if (oldestKey !== undefined) {
      clientSignedUrlCache.delete(oldestKey);
    }
  }

  clientSignedUrlCache.set(key, {
    signedUrl,
    expiresAtMs: extractClientSignedUrlExpiryMs(signedUrl),
  });
}

export function invalidateCachedSignedUrl(
  userId: string,
  storagePath: string,
  matchingUrl?: string
): void {
  if (typeof window === 'undefined' || !userId || !storagePath) return;

  const key = makeClientCacheKey(userId, storagePath);
  if (matchingUrl) {
    const existing = clientSignedUrlCache.get(key);
    if (existing && existing.signedUrl !== matchingUrl) {
      return;
    }
  }

  clientSignedUrlCache.delete(key);
}

export function clearSignedUrlCache(userId?: string): void {
  if (typeof window === 'undefined') return;

  if (!userId) {
    clientSignedUrlCache.clear();
    return;
  }

  const prefix = `${userId}\0`;
  for (const key of Array.from(clientSignedUrlCache.keys())) {
    if (key.startsWith(prefix)) {
      clientSignedUrlCache.delete(key);
    }
  }
}

/**
 * Reuses valid in-memory signed URLs across route navigations for the same user,
 * keeping <img src> stable so browser HTTP disk/memory caching hits cleanly.
 */
export function useStableSignedUrlMap(
  userId: string,
  serverSignedUrlMap: Record<string, string>
) {
  const [initialReusedUrls] = useState<Record<string, string>>(() =>
    readValidCachedUrls(userId, serverSignedUrlMap)
  );
  const [overrides, setOverrides] = useState<Record<string, string>>({});

  const signedUrlMap = useMemo(
    () => ({
      ...serverSignedUrlMap,
      ...initialReusedUrls,
      ...overrides,
    }),
    [serverSignedUrlMap, initialReusedUrls, overrides]
  );

  useEffect(() => {
    for (const [path, url] of Object.entries(signedUrlMap)) {
      if (url) {
        storeCachedUrl(userId, path, url);
      }
    }
  }, [userId, signedUrlMap]);

  const updateCachedUrl = useCallback(
    (storagePath: string, signedUrl: string) => {
      if (!storagePath) return;
      if (signedUrl) {
        setCachedSignedUrl(userId, storagePath, signedUrl);
      } else {
        invalidateCachedSignedUrl(userId, storagePath);
      }
      setOverrides((prev) => ({
        ...prev,
        [storagePath]: signedUrl,
      }));
    },
    [userId]
  );

  const handleImageError = useCallback(
    (storagePath: string, failedUrl: string) => {
      if (!storagePath || !failedUrl) return;

      invalidateCachedSignedUrl(userId, storagePath, failedUrl);

      const freshServerUrl = serverSignedUrlMap[storagePath];
      const nextFallbackUrl =
        freshServerUrl && freshServerUrl !== failedUrl ? freshServerUrl : '';

      if (nextFallbackUrl) {
        setCachedSignedUrl(userId, storagePath, nextFallbackUrl);
      }

      setOverrides((prev) => {
        if (prev[storagePath] === nextFallbackUrl) return prev;
        return {
          ...prev,
          [storagePath]: nextFallbackUrl,
        };
      });
    },
    [userId, serverSignedUrlMap]
  );

  return {
    signedUrlMap,
    updateCachedUrl,
    handleImageError,
  };
}
