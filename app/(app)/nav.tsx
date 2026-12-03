'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

// The list of navigation items.
// Each item has a label (display text) and an href (URL path).
const navItems = [
  { label: 'Dashboard', href: '/dashboard' },
  { label: 'Wardrobe',  href: '/wardrobe'  },
  { label: 'Outfits',   href: '/outfits'   },
  { label: 'Profile',   href: '/profile'   },
];

export default function Nav() {
  // usePathname() returns the current URL path, e.g. "/dashboard".
  // We use this to know which nav item is currently "active".
  const pathname = usePathname();
  const router = useRouter();

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const loggingOutRef = useRef(false);

  const redirectToLogin = useCallback(() => {
    router.replace('/login');
    router.refresh();
  }, [router]);

  useEffect(() => {
    const supabase = createClient();

    const verifyActiveSession = async () => {
      try {
        const {
          data: { user },
          error,
        } = await supabase.auth.getUser();
        if (error || !user) {
          redirectToLogin();
        }
      } catch {
        redirectToLogin();
      }
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        redirectToLogin();
      } else if (!session) {
        void verifyActiveSession();
      }
    });

    // Guard against browser Back/Forward Cache (bfcache) restoring a protected page after logout
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        void verifyActiveSession();
      }
    };

    window.addEventListener('pageshow', handlePageShow);

    return () => {
      subscription.unsubscribe();
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [redirectToLogin]);

  const handleLogout = async () => {
    if (loggingOutRef.current) return;

    loggingOutRef.current = true;
    setIsLoggingOut(true);
    setLogoutError(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();

      if (error) {
        throw error;
      }

      redirectToLogin();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to log out. Please try again.';
      setLogoutError(message);
      loggingOutRef.current = false;
      setIsLoggingOut(false);
    }
  };

  return (
    <nav className="flex h-full flex-col px-3 py-7">
      {/* ── Brand ─────────────────────────────────────────────── */}
      <Link href="/dashboard" className="mb-8 block px-2">
        <Image
          src="/brand/rack-logo.png"
          alt="Rack"
          width={96}
          height={32}
          loading="eager"
          className="object-contain"
        />
      </Link>

      {/* ── Nav Links ─────────────────────────────────────────── */}
      <ul className="flex flex-col gap-0.5">
        {navItems.map((item) => {
          // An item is active when the current path starts with its href.
          // e.g. "/wardrobe/add" should still highlight "Wardrobe".
          const isActive = pathname.startsWith(item.href);

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={[
                  // Base styles — all items share these
                  'flex items-center rounded-[10px] px-3 py-2 text-sm transition-colors',
                  isActive
                    // Active: burgundy text + very light warm tint background
                    ? 'bg-rack-border/40 font-medium text-rack-accent'
                    // Inactive: muted text, subtle hover
                    : 'font-normal text-rack-muted hover:bg-rack-border/30 hover:text-rack-text',
                ].join(' ')}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>

      {/* ── Bottom Logout ─────────────────────────────────────── */}
      <div className="mt-auto border-t border-rack-border pt-3">
        {logoutError && (
          <p className="mb-2 px-3 text-xs text-red-600" role="alert">
            {logoutError}
          </p>
        )}
        <button
          type="button"
          onClick={handleLogout}
          disabled={isLoggingOut}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-[10px] px-3 py-2 text-sm font-normal text-rack-muted transition-colors hover:bg-rack-border/30 hover:text-rack-accent disabled:cursor-not-allowed disabled:opacity-60"
        >
          <svg
            className="h-4 w-4 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.75}
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15m3 0 3-3m0 0-3-3m3 3H9"
            />
          </svg>
          <span>{isLoggingOut ? 'Logging out...' : 'Log out'}</span>
        </button>
      </div>
    </nav>
  );
}
