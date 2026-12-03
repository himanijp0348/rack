'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';

const navLinks = [
  { id: 'home', label: 'Home', href: '#home' },
  { id: 'about', label: 'About', href: '#about' },
  { id: 'features', label: 'Features', href: '#features' },
  { id: 'how-it-works', label: 'How it works', href: '#how-it-works' },
  { id: 'preview', label: 'Preview', href: '#preview' },
] as const;

const OBSERVED_SECTION_IDS = [
  'home',
  'about',
  'features',
  'how-it-works',
  'preview',
  'closing',
] as const;

type SectionId = (typeof OBSERVED_SECTION_IDS)[number];

export function LandingNav() {
  const [activeSection, setActiveSection] = useState<SectionId>('home');
  const headerRef = useRef<HTMLElement | null>(null);
  const programmaticTargetRef = useRef<SectionId | null>(null);
  const unlockTimerRef = useRef<number | null>(null);

  const clearProgrammaticLock = useCallback(() => {
    programmaticTargetRef.current = null;
    if (unlockTimerRef.current !== null) {
      window.clearTimeout(unlockTimerRef.current);
      unlockTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    const elements = OBSERVED_SECTION_IDS.map((id) => document.getElementById(id)).filter(
      (el): el is HTMLElement => el !== null
    );
    if (elements.length === 0) return;

    const visibleHeights = new Map<SectionId, number>();
    const navOffset = headerRef.current?.offsetHeight ?? 88;

    const updateFromVisibleSections = () => {
      if (programmaticTargetRef.current) return;

      if (window.scrollY <= 8) {
        setActiveSection('home');
        return;
      }

      let bestId: SectionId | null = null;
      let bestHeight = 0;

      for (const id of OBSERVED_SECTION_IDS) {
        const height = visibleHeights.get(id) ?? 0;
        if (height > bestHeight) {
          bestHeight = height;
          bestId = id;
        }
      }

      if (bestId && bestHeight > 0) {
        setActiveSection(bestId);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = entry.target.id as SectionId;
          visibleHeights.set(id, entry.isIntersecting ? entry.intersectionRect.height : 0);
        }
        updateFromVisibleSections();
      },
      {
        rootMargin: `-${navOffset}px 0px 0px 0px`,
        threshold: [0, 0.15, 0.35, 0.55, 0.75, 0.95],
      }
    );

    for (const el of elements) {
      observer.observe(el);
    }

    const handleScrollEnd = () => {
      if (programmaticTargetRef.current) {
        clearProgrammaticLock();
        updateFromVisibleSections();
      }
    };

    const handleUserScrollInput = () => {
      if (programmaticTargetRef.current) {
        clearProgrammaticLock();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        programmaticTargetRef.current &&
        ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(event.key)
      ) {
        clearProgrammaticLock();
      }
    };

    window.addEventListener('scrollend', handleScrollEnd, { passive: true });
    window.addEventListener('wheel', handleUserScrollInput, { passive: true });
    window.addEventListener('touchstart', handleUserScrollInput, { passive: true });
    window.addEventListener('keydown', handleKeyDown, { passive: true });

    return () => {
      observer.disconnect();
      clearProgrammaticLock();
      window.removeEventListener('scrollend', handleScrollEnd);
      window.removeEventListener('wheel', handleUserScrollInput);
      window.removeEventListener('touchstart', handleUserScrollInput);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [clearProgrammaticLock]);

  const handleSectionClick = useCallback(
    (event: MouseEvent<HTMLAnchorElement>, sectionId: Exclude<SectionId, 'closing'>) => {
      event.preventDefault();

      const target = document.getElementById(sectionId);
      if (!target) return;

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const behavior: ScrollBehavior = reducedMotion ? 'auto' : 'smooth';

      clearProgrammaticLock();
      setActiveSection(sectionId);

      if (!reducedMotion) {
        programmaticTargetRef.current = sectionId;
        unlockTimerRef.current = window.setTimeout(() => {
          programmaticTargetRef.current = null;
          unlockTimerRef.current = null;
        }, 900);
      }

      if (sectionId === 'home') {
        window.scrollTo({ top: 0, behavior });
      } else {
        target.scrollIntoView({ behavior, block: 'start' });
      }

      window.history.replaceState(null, '', `#${sectionId}`);
    },
    [clearProgrammaticLock]
  );

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-50 w-full border-b border-rack-border bg-[#FDFCFB]"
    >
      <div className="mx-auto flex h-20 w-full max-w-[1480px] items-center justify-between px-6 sm:h-[88px] sm:px-10 lg:px-12">
        {/* Left: Brand Wordmark (navigates smoothly back to Hero) */}
        <a
          href="#home"
          onClick={(event) => handleSectionClick(event, 'home')}
          className="inline-flex shrink-0 items-center py-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-rack-accent"
          aria-label="Rack home"
        >
          <Image
            src="/brand/rack-logo.png"
            alt="Rack"
            width={168}
            height={56}
            loading="eager"
            className="-ml-[30px] h-11 w-auto object-contain sm:-ml-[38px] sm:h-14"
          />
        </a>

        {/* Centre: Section Links */}
        <nav
          aria-label="Primary"
          className="hidden items-center gap-2 md:flex lg:gap-4 xl:gap-6"
        >
          {navLinks.map((link) => {
            const isActive = activeSection === link.id;
            return (
              <a
                key={link.id}
                href={link.href}
                onClick={(event) => handleSectionClick(event, link.id)}
                aria-current={isActive ? 'location' : undefined}
                className={`relative whitespace-nowrap px-2.5 py-2 text-[15px] tracking-tight transition-colors duration-200 lg:px-3 lg:text-base ${
                  isActive
                    ? 'font-medium text-rack-accent'
                    : 'font-normal text-rack-muted hover:text-rack-text'
                }`}
              >
                {link.label}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute right-2.5 bottom-1 left-2.5 h-[1.5px] origin-center rounded-full bg-rack-accent transition-[transform,opacity] duration-200 motion-reduce:transition-none lg:right-3 lg:left-3 ${
                    isActive ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
                  }`}
                />
              </a>
            );
          })}
        </nav>

        {/* Right: Auth Actions */}
        <div className="flex shrink-0 items-center gap-3 sm:gap-5">
          <Link
            href="/login"
            className="whitespace-nowrap px-3 py-2 text-[15px] font-medium text-rack-muted transition-colors hover:text-rack-text lg:text-base"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-lg bg-rack-accent px-5 text-[15px] font-medium text-white transition-colors hover:bg-rack-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rack-accent sm:h-11 sm:px-6 lg:text-base"
          >
            Get started
          </Link>
        </div>
      </div>

      {/* Compact section navigation on mobile viewports */}
      <nav
        aria-label="Section links"
        className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 pb-2.5 md:hidden"
      >
        {navLinks.map((link) => {
          const isActive = activeSection === link.id;
          return (
            <a
              key={link.id}
              href={link.href}
              onClick={(event) => handleSectionClick(event, link.id)}
              aria-current={isActive ? 'location' : undefined}
              className={`relative px-1.5 py-1 text-[13.5px] transition-colors duration-200 ${
                isActive
                  ? 'font-medium text-rack-accent'
                  : 'font-medium text-rack-muted hover:text-rack-text'
              }`}
            >
              {link.label}
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute right-1.5 bottom-0 left-1.5 h-[1.5px] origin-center rounded-full bg-rack-accent transition-[transform,opacity] duration-200 motion-reduce:transition-none ${
                  isActive ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
                }`}
              />
            </a>
          );
        })}
      </nav>
    </header>
  );
}
