'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { clearSignedUrlCache } from '@/lib/storage/client-signed-url-cache';
import { createClient } from '@/lib/supabase/client';

const SIDEBAR_STORAGE_KEY = 'rack:sidebar:collapsed';
const SIDEBAR_CHANGE_EVENT = 'rack-sidebar-collapsed-change';

function subscribeSidebarState(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(SIDEBAR_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(SIDEBAR_CHANGE_EVENT, callback);
  };
}

function getSidebarSnapshot(): boolean {
  return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
}

const getSidebarServerSnapshot = (): boolean => false;

const navItems = [
  { label: 'Dashboard', href: '/dashboard', icon: 'layout-dashboard' },
  { label: 'Wardrobe', href: '/wardrobe', icon: 'shirt' },
  { label: 'Outfits', href: '/outfits', icon: 'layers' },
  { label: 'Profile', href: '/profile', icon: 'user-round' },
] as const;

type NavIconName = (typeof navItems)[number]['icon'];

function NavItemIcon({ name, className }: { name: NavIconName; className?: string }) {
  switch (name) {
    case 'layout-dashboard':
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.65}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect width="7" height="9" x="3" y="3" rx="1.5" />
          <rect width="7" height="5" x="14" y="3" rx="1.5" />
          <rect width="7" height="9" x="14" y="12" rx="1.5" />
          <rect width="7" height="5" x="3" y="16" rx="1.5" />
        </svg>
      );
    case 'shirt':
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.65}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23Z" />
        </svg>
      );
    case 'layers':
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.65}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" />
          <path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12" />
          <path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17" />
        </svg>
      );
    case 'user-round':
      return (
        <svg
          className={className}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.65}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="8" r="5" />
          <path d="M20 21a8 8 0 0 0-16 0" />
        </svg>
      );
  }
}

interface NavProps {
  userFirstName: string;
  userInitials: string;
}

export default function Nav({ userFirstName, userInitials }: NavProps) {
  const pathname = usePathname();
  const router = useRouter();

  const isCollapsed = useSyncExternalStore(
    subscribeSidebarState,
    getSidebarSnapshot,
    getSidebarServerSnapshot
  );

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const loggingOutRef = useRef(false);

  const redirectToLogin = useCallback(() => {
    clearSignedUrlCache();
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
        clearSignedUrlCache();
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

  const handleToggleCollapse = () => {
    const next = !isCollapsed;
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
    window.dispatchEvent(new Event(SIDEBAR_CHANGE_EVENT));
  };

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

      clearSignedUrlCache();
      redirectToLogin();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unable to log out. Please try again.';
      setLogoutError(message);
      loggingOutRef.current = false;
      setIsLoggingOut(false);
    }
  };

  return (
    <>
      {/* ── Mobile Top Navigation Bar (< md) ──────────────────── */}
      <header className="sticky top-0 z-30 border-b border-rack-border bg-[#F7F5F1] md:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Link
            href="/dashboard"
            aria-label="Rack dashboard"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rack-accent"
          >
            <Image
              src="/brand/rack-logo.png"
              alt="Rack"
              width={108}
              height={36}
              loading="eager"
              className="h-9 w-[108px] object-contain"
            />
          </Link>

          <div className="flex items-center gap-2">
            <div
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-rack-accent/20 bg-rack-accent/10 text-xs font-semibold text-rack-accent select-none"
            >
              {userInitials}
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="rack-mobile-nav"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-rack-border bg-rack-surface text-rack-text transition-colors hover:border-rack-accent/45 hover:text-rack-accent"
            >
              {mobileMenuOpen ? (
                <svg
                  className="h-4.5 w-4.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.75}
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg
                  className="h-4.5 w-4.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.75}
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            id="rack-mobile-nav"
            aria-label="Mobile navigation"
            className="border-t border-rack-border/80 bg-[#F7F5F1] px-4 py-3 space-y-3"
          >
            <ul className="space-y-1">
              {navItems.map((item) => {
                const isActive = pathname.startsWith(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => setMobileMenuOpen(false)}
                      className={[
                        'relative flex h-10 items-center gap-3 rounded-[10px] px-3 text-sm transition-colors',
                        isActive
                          ? 'bg-rack-accent/[0.08] font-medium text-rack-accent'
                          : 'font-normal text-rack-muted hover:bg-rack-border/40 hover:text-rack-text',
                      ].join(' ')}
                    >
                      <NavItemIcon name={item.icon} className="h-[18px] w-[18px] shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="flex items-center justify-between border-t border-rack-border/80 pt-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-rack-text">{userFirstName}</p>
                <p className="truncate text-[11px] text-rack-muted">My wardrobe</p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-rack-border bg-rack-surface px-3 text-xs font-medium text-rack-text transition-colors hover:border-rack-accent/45 hover:text-rack-accent disabled:opacity-60"
              >
                <span>{isLoggingOut ? 'Logging out...' : 'Log out'}</span>
              </button>
            </div>
            {logoutError && (
              <p className="text-xs text-red-600" role="alert">
                {logoutError}
              </p>
            )}
          </nav>
        )}
      </header>

      {/* ── Desktop & Tablet Collapsible Sidebar (md+) ────────────── */}
      <aside
        className={[
          'hidden md:block sticky top-0 h-screen shrink-0 overflow-y-auto border-r border-rack-border bg-[#F7F5F1] transition-[width] duration-200 ease-out motion-reduce:transition-none',
          isCollapsed ? 'w-[72px]' : 'w-[228px]',
        ].join(' ')}
      >
      <nav
        aria-label="Workspace navigation"
        className={[
          'flex h-full flex-col',
          isCollapsed ? 'px-2.5' : 'px-3.5',
        ].join(' ')}
      >
        {/* ── Brand Logo Area ─────────────────────────────────── */}
        <div
          className={[
            'relative flex shrink-0 flex-col items-center border-b border-rack-border/80',
            isCollapsed ? 'pt-4 pb-3' : 'pt-5 pb-4',
          ].join(' ')}
        >
          <Link
            href="/dashboard"
            title="Rack dashboard"
            aria-label="Rack dashboard"
            className="flex items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rack-accent"
          >
            {isCollapsed ? (
              <Image
                src="/brand/rack-icon-logo.png"
                alt="Rack"
                width={42}
                height={38}
                loading="eager"
                className="h-[38px] w-[42px] object-contain"
              />
            ) : (
              /* Offset 1.5px left to balance 23.3% left vs 21.2% right transparent padding in rack-logo.png */
              <Image
                src="/brand/rack-logo.png"
                alt="Rack"
                width={144}
                height={48}
                loading="eager"
                className="h-12 w-36 -translate-x-[1.5px] object-contain"
              />
            )}
          </Link>

          <button
            type="button"
            onClick={handleToggleCollapse}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!isCollapsed}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={[
              'inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-rack-muted transition-colors duration-150 hover:bg-rack-border/45 hover:text-rack-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rack-accent',
              isCollapsed ? 'mt-2' : 'absolute top-3.5 right-0',
            ].join(' ')}
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.65}
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect width="18" height="18" x="3" y="3" rx="2" />
              <path d="M9 3v18" />
              {isCollapsed ? (
                <path d="m14 9 3 3-3 3" />
              ) : (
                <path d="m16 15-3-3 3-3" />
              )}
            </svg>
          </button>
        </div>

        {/* ── Workspace Navigation ────────────────────────────── */}
        <div className="flex-1 pt-5">
          {!isCollapsed && (
            <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-rack-muted/80">
              WORKSPACE
            </p>
          )}

          <ul className="flex flex-col gap-1">
            {navItems.map((item) => {
              const isActive = pathname.startsWith(item.href);

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    title={isCollapsed ? item.label : undefined}
                    aria-label={item.label}
                    aria-current={isActive ? 'page' : undefined}
                    className={[
                      'relative flex h-10 items-center rounded-[10px] text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rack-accent',
                      isCollapsed ? 'justify-center px-0' : 'gap-3 px-3',
                      isActive
                        ? 'bg-rack-accent/[0.08] font-medium text-rack-accent'
                        : 'font-normal text-rack-muted hover:bg-rack-border/40 hover:text-rack-text',
                    ].join(' ')}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-r-full bg-rack-accent"
                      />
                    )}
                    <NavItemIcon
                      name={item.icon}
                      className="h-[18px] w-[18px] shrink-0"
                    />
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        {/* ── Personalized Bottom User Section ────────────────── */}
        <div className="mt-auto shrink-0 border-t border-rack-border/80 pt-3.5 pb-5">
          {logoutError && !isCollapsed && (
            <p className="mb-2 px-1.5 text-xs text-red-600" role="alert">
              {logoutError}
            </p>
          )}

          {isCollapsed ? (
            <div className="flex flex-col items-center gap-2.5">
              <div
                title={`${userFirstName} · My wardrobe`}
                aria-label={`${userFirstName}, My wardrobe`}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-rack-accent/20 bg-rack-accent/10 text-xs font-semibold text-rack-accent select-none"
              >
                {userInitials}
              </div>

              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                aria-label="Log out"
                title={isLoggingOut ? 'Logging out...' : 'Log out'}
                className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-rack-muted transition-colors duration-150 hover:bg-rack-border/45 hover:text-rack-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rack-accent disabled:cursor-not-allowed disabled:opacity-60"
              >
                <svg
                  className="h-[18px] w-[18px] shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.65}
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15m3 0 3-3m0 0-3-3m3 3H9"
                  />
                </svg>
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex min-w-0 items-center gap-2.5">
                <div
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-rack-accent/20 bg-rack-accent/10 text-xs font-semibold text-rack-accent select-none"
                >
                  {userInitials}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium leading-tight text-rack-text">
                    {userFirstName}
                  </p>
                  <p className="truncate text-[11px] leading-tight text-rack-muted">
                    My wardrobe
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                aria-label="Log out"
                title={isLoggingOut ? 'Logging out...' : 'Log out'}
                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-rack-muted transition-colors duration-150 hover:bg-rack-border/45 hover:text-rack-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rack-accent disabled:cursor-not-allowed disabled:opacity-60"
              >
                <svg
                  className="h-[17px] w-[17px] shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.65}
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15m3 0 3-3m0 0-3-3m3 3H9"
                  />
                </svg>
              </button>
            </div>
          )}
        </div>
      </nav>
      </aside>
    </>
  );
}
