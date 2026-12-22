import { cache } from 'react';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // The `setAll` method was called from a Server Component.
            // This can be ignored if middleware is refreshing user sessions.
          }
        },
      },
    }
  );
}

/**
 * Request-scoped Supabase server client shared within a single RSC render pass.
 * Never caches across HTTP requests or user sessions.
 */
export const getServerClient = cache(async () => createClient());

/**
 * Request-scoped verified user lookup (`supabase.auth.getUser()`).
 * Deduplicates Auth API calls across app/(app)/layout.tsx and nested Server Components
 * within the same request while preserving strict per-request server session verification.
 */
export const getAuthenticatedUser = cache(async () => {
  const supabase = await getServerClient();
  return supabase.auth.getUser();
});
