export const DEFAULT_POST_AUTH_PATH = '/dashboard';

const DISALLOWED_REDIRECT_PREFIXES = ['/login', '/signup', '/auth/'];

/**
 * Validates an internal redirect destination to prevent open redirects and auth loops.
 */
export function getSafeRedirectPath(
  rawPath: string | null | undefined,
  fallback: string = DEFAULT_POST_AUTH_PATH
): string {
  if (typeof rawPath !== 'string') return fallback;

  const trimmed = rawPath.trim();
  if (!trimmed || !trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return fallback;
  }

  // Reject backslashes and ASCII control characters
  if (trimmed.includes('\\') || /[\u0000-\u001f\u007f]/.test(trimmed)) {
    return fallback;
  }

  try {
    const parsed = new URL(trimmed, 'http://localhost');
    if (parsed.origin !== 'http://localhost') {
      return fallback;
    }

    if (!parsed.pathname.startsWith('/') || parsed.pathname.startsWith('//')) {
      return fallback;
    }

    if (
      DISALLOWED_REDIRECT_PREFIXES.some(
        (prefix) =>
          parsed.pathname === prefix || parsed.pathname.startsWith(`${prefix}/`) || (prefix.endsWith('/') && parsed.pathname.startsWith(prefix))
      )
    ) {
      return fallback;
    }

    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
