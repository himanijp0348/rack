'use client';

import { Instrument_Serif, Manrope } from 'next/font/google';
import Link from 'next/link';
import { useStableSignedUrlMap } from '@/lib/storage/client-signed-url-cache';
import type { WardrobeItem } from '@/types/clothing';
import './dashboard.css';
import { DashboardGreeting } from './dashboard-greeting';
import {
  buildCategoryBreakdown,
  buildColorPalette,
  selectDiscoveryItems,
} from './dashboard-utils';

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  display: 'swap',
});

const manrope = Manrope({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  display: 'swap',
});

interface DashboardViewProps {
  userId: string;
  firstName: string | null;
  dateKey: string;
  items: WardrobeItem[];
  signedUrlMap: Record<string, string>;
}

export function DashboardView({
  userId,
  firstName,
  dateKey,
  items,
  signedUrlMap: serverSignedUrlMap,
}: DashboardViewProps) {
  const { signedUrlMap, handleImageError } = useStableSignedUrlMap(
    userId,
    serverSignedUrlMap
  );
  const totalItems = items.length;
  const distinctCategories = new Set(items.map((item) => item.category)).size;
  const favouritesCount = items.filter((item) => item.is_favorite).length;

  const recentItems = items.slice(0, 5);
  const recentIds = new Set(recentItems.map((item) => item.id));
  const discoveryItems = selectDiscoveryItems(items, recentIds, dateKey, 4);
  const categoryBreakdown = buildCategoryBreakdown(items);
  const maxCategoryCount = Math.max(...categoryBreakdown.map((c) => c.count), 1);
  const colorPalette = buildColorPalette(items);

  return (
    <div className={`${manrope.className} w-full max-w-[1320px] space-y-6`}>
      {/* ── Compact Personalized Header ───────────────────────────── */}
      <header className="flex flex-col justify-between gap-4 border-b border-rack-border/80 pb-5 sm:flex-row sm:items-end">
        <DashboardGreeting
          firstName={firstName}
          serifClassName={instrumentSerif.className}
        />

        <Link
          href="/wardrobe/add"
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-rack-accent px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover"
        >
          <span aria-hidden="true" className="text-base leading-none">
            +
          </span>
          <span>Add item</span>
        </Link>
      </header>

      {/* ── Wardrobe Overview (3 Metrics) ─────────────────────────── */}
      <section aria-label="Wardrobe overview">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex items-start justify-between rounded-lg border border-rack-border bg-rack-surface px-5 py-4">
            <div>
              <p className="text-xs font-medium text-rack-muted">Wardrobe items</p>
              <p
                className={`${instrumentSerif.className} dashboard-serif-display mt-1.5 text-3xl leading-none text-rack-text sm:text-[34px]`}
              >
                {totalItems}
              </p>
            </div>
            <svg
              className="mt-0.5 h-4 w-4 text-rack-muted"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 7a2 2 0 1 0-1.9-2.6M12 7v2.2M12 9.2 3.4 15.2c-.6.4-.3 1.3.4 1.3h16.4c.7 0 1-.9.4-1.3L12 9.2Z"
              />
            </svg>
          </div>

          <div className="flex items-start justify-between rounded-lg border border-rack-border bg-rack-surface px-5 py-4">
            <div>
              <p className="text-xs font-medium text-rack-muted">Categories</p>
              <p
                className={`${instrumentSerif.className} dashboard-serif-display mt-1.5 text-3xl leading-none text-rack-text sm:text-[34px]`}
              >
                {distinctCategories}
              </p>
            </div>
            <svg
              className="mt-0.5 h-4 w-4 text-rack-muted"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3.75 6A2.25 2.25 0 0 1 6 3.75h2.25A2.25 2.25 0 0 1 10.5 6v2.25a2.25 2.25 0 0 1-2.25 2.25H6a2.25 2.25 0 0 1-2.25-2.25V6ZM3.75 15.75A2.25 2.25 0 0 1 6 13.5h2.25a2.25 2.25 0 0 1 2.25 2.25V18a2.25 2.25 0 0 1-2.25 2.25H6A2.25 2.25 0 0 1 3.75 18v-2.25ZM13.5 6a2.25 2.25 0 0 1 2.25-2.25H18A2.25 2.25 0 0 1 20.25 6v2.25A2.25 2.25 0 0 1 18 10.5h-2.25a2.25 2.25 0 0 1-2.25-2.25V6ZM13.5 15.75a2.25 2.25 0 0 1 2.25-2.25H18a2.25 2.25 0 0 1 2.25 2.25V18A2.25 2.25 0 0 1 18 20.25h-2.25A2.25 2.25 0 0 1 13.5 18v-2.25Z"
              />
            </svg>
          </div>

          <div className="flex items-start justify-between rounded-lg border border-rack-border bg-rack-surface px-5 py-4">
            <div>
              <p className="text-xs font-medium text-rack-muted">Favourites</p>
              <p
                className={`${instrumentSerif.className} dashboard-serif-display mt-1.5 text-3xl leading-none text-rack-text sm:text-[34px]`}
              >
                {favouritesCount}
              </p>
            </div>
            <svg
              className="mt-0.5 h-4 w-4 text-rack-muted"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z"
              />
            </svg>
          </div>
        </div>
      </section>

      {totalItems === 0 ? (
        /* ── Empty Wardrobe State ────────────────────────────────── */
        <section className="rounded-xl border border-rack-border bg-[#F4F1EC] px-6 py-14 text-center sm:px-10">
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-rack-muted">
            YOUR DIGITAL CLOSET
          </p>
          <h2
            className={`${instrumentSerif.className} dashboard-serif-display-center mt-3 text-3xl font-normal tracking-[-0.015em] text-rack-text sm:text-4xl`}
          >
            Your wardrobe awaits.
          </h2>
          <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-rack-muted">
            Start digitizing the pieces you own to track categories, surface your colour palette,
            and keep everything in plain sight.
          </p>
          <div className="mt-6">
            <Link
              href="/wardrobe/add"
              className="inline-flex items-center justify-center rounded-lg bg-rack-accent px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover"
            >
              Add your first item
            </Link>
          </div>
        </section>
      ) : (
        <>
          {/* ── Main Asymmetric Section (60:40) ───────────────────────── */}
          <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left (60%): Rediscover your wardrobe */}
            <div className="flex flex-col justify-between rounded-xl border border-rack-border bg-[#F4F1EC] p-6 lg:col-span-7">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-rack-muted">
                    YOUR PERSONAL STYLE
                  </p>
                  <h2
                    className={`${instrumentSerif.className} dashboard-serif-display mt-2 text-2xl font-normal tracking-[-0.015em] text-rack-text sm:text-[30px]`}
                  >
                    From your own closet.
                  </h2>
                  <p className="mt-1 text-sm text-rack-muted">
                    Rediscover the pieces you already love.
                  </p>
                </div>

                <Link
                  href="/wardrobe"
                  className="inline-flex shrink-0 items-center text-xs font-medium text-rack-accent transition-colors hover:text-rack-accent-hover"
                >
                  Explore your wardrobe →
                </Link>
              </div>

              {discoveryItems.length === 0 ? (
                <div className="mt-5 flex min-h-[180px] flex-col items-center justify-center rounded-lg border border-rack-border/80 bg-rack-surface/80 px-5 py-8 text-center">
                  <p className="text-sm font-medium text-rack-text">
                    More wardrobe pieces will rotate in here soon.
                  </p>
                  <p className="mt-1 max-w-sm text-xs leading-relaxed text-rack-muted">
                    Your newest five items are highlighted below. Add additional pieces to surface
                    earlier favourites here each day.
                  </p>
                </div>
              ) : (
                <div
                  className={`mt-5 grid gap-3 ${
                    discoveryItems.length === 1
                      ? 'max-w-[240px] grid-cols-1'
                      : discoveryItems.length === 2
                      ? 'grid-cols-2'
                      : discoveryItems.length === 3
                      ? 'grid-cols-3'
                      : 'grid-cols-2 sm:grid-cols-4'
                  }`}
                >
                  {discoveryItems.map((item) => {
                    const imageUrl = signedUrlMap[item.image_url] ?? '';
                    return (
                      <div
                        key={item.id}
                        className="group flex flex-col overflow-hidden rounded-lg border border-rack-border/80 bg-rack-surface p-2.5 transition-colors hover:border-rack-accent/40"
                      >
                        <div className="relative aspect-[4/5] w-full bg-rack-bg/70">
                          {imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={imageUrl}
                              alt={item.item_name}
                              decoding="async"
                              onError={() => handleImageError(item.image_url, imageUrl)}
                              className="h-full w-full object-contain p-1.5 transition-transform duration-300 group-hover:scale-[1.03]"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[11px] text-rack-muted">
                              No preview
                            </div>
                          )}
                        </div>
                        <p className="mt-2 truncate text-xs font-medium text-rack-text">
                          {item.item_name}
                        </p>
                        <p className="text-[11px] capitalize text-rack-muted">
                          {item.category}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right (40%): Wardrobe breakdown */}
            <div className="flex flex-col justify-between rounded-xl border border-rack-border bg-rack-surface p-6 lg:col-span-5">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-rack-muted">
                  DISTRIBUTION
                </p>
                <h2
                  className={`${instrumentSerif.className} dashboard-serif-display mt-2 text-2xl font-normal tracking-[-0.015em] text-rack-text sm:text-[28px]`}
                >
                  Your closet at a glance
                </h2>
              </div>

              <div className="mt-5 space-y-3.5">
                {categoryBreakdown.map((cat) => {
                  const widthPercent =
                    cat.count === 0 ? 0 : Math.max((cat.count / maxCategoryCount) * 100, 8);
                  return (
                    <div key={cat.key} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-rack-text">{cat.label}</span>
                        <span className="tabular-nums text-rack-muted">{cat.count}</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-rack-bg">
                        <div
                          className="h-full rounded-full transition-[width] duration-300"
                          style={{
                            width: `${widthPercent}%`,
                            backgroundColor: cat.barColor,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* ── Recently Added ────────────────────────────────────────── */}
          <section aria-labelledby="recently-added-heading" className="space-y-3.5">
            <div className="flex items-baseline justify-between gap-4">
              <h2
                id="recently-added-heading"
                className={`${instrumentSerif.className} dashboard-serif-display text-2xl font-normal tracking-[-0.015em] text-rack-text sm:text-[28px]`}
              >
                Recently added
              </h2>
              <Link
                href="/wardrobe"
                className="text-xs font-medium text-rack-accent transition-colors hover:text-rack-accent-hover"
              >
                View wardrobe →
              </Link>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {recentItems.map((item) => {
                const imageUrl = signedUrlMap[item.image_url] ?? '';
                return (
                  <article
                    key={item.id}
                    className="group overflow-hidden rounded-lg border border-rack-border/80 bg-rack-surface transition-colors hover:border-rack-accent/40"
                  >
                    <div className="relative aspect-[4/5] w-full bg-rack-bg">
                      {imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={imageUrl}
                          alt={item.item_name}
                          decoding="async"
                          onError={() => handleImageError(item.image_url, imageUrl)}
                          className="h-full w-full object-contain p-3 transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs text-rack-muted">
                          Image unavailable
                        </div>
                      )}

                      {item.is_favorite && (
                        <span
                          title="Favourite"
                          aria-label="Favourite item"
                          className="absolute top-2.5 right-2.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-rack-surface/90 text-rack-accent shadow-2xs"
                        >
                          <svg
                            className="h-3.5 w-3.5 fill-current"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                          >
                            <path d="M11.645 20.91l-.007-.003-.022-.012a15.247 15.247 0 01-.383-.218 25.18 25.18 0 01-4.244-3.17C4.688 15.36 2.25 12.174 2.25 8.25 2.25 5.322 4.714 3 7.688 3A5.5 5.5 0 0112 5.052 5.5 5.5 0 0116.313 3c2.973 0 5.437 2.322 5.437 5.25 0 3.925-2.438 7.111-4.739 9.256a25.175 25.175 0 01-4.244 3.17 15.247 15.247 0 01-.383.219l-.022.012-.007.004-.003.001a.752.752 0 01-.704 0l-.003-.001z" />
                          </svg>
                        </span>
                      )}
                    </div>

                    <div className="p-3">
                      <h3 className="line-clamp-1 text-sm font-medium text-rack-text">
                        {item.item_name}
                      </h3>
                      <p className="mt-0.5 text-xs capitalize text-rack-muted">
                        {item.category}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* ── Wardrobe Colour Palette ───────────────────────────────── */}
          <section className="rounded-xl border border-rack-border bg-rack-surface p-6">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-baseline">
              <div>
                <h2
                  className={`${instrumentSerif.className} dashboard-serif-display text-2xl font-normal tracking-[-0.015em] text-rack-text sm:text-[28px]`}
                >
                  Your closet in colour.
                </h2>
                <p className="mt-0.5 text-sm text-rack-muted">
                  A little look at the colours you gravitate towards.
                </p>
              </div>
              <span className="text-xs text-rack-muted">
                {colorPalette.length}{' '}
                {colorPalette.length === 1 ? 'shade' : 'shades'} across {totalItems}{' '}
                {totalItems === 1 ? 'piece' : 'pieces'}
              </span>
            </div>

            {colorPalette.length > 0 && (
              <>
                <div
                  className="mt-5 flex h-4 w-full overflow-hidden rounded-full border border-rack-border/80 bg-rack-bg"
                  role="img"
                  aria-label="Wardrobe colour distribution"
                >
                  {colorPalette.map((swatch, index) => (
                    <div
                      key={swatch.colorKey}
                      title={`${swatch.label}: ${swatch.count}`}
                      className={
                        index < colorPalette.length - 1
                          ? 'h-full border-r border-rack-surface/70'
                          : 'h-full'
                      }
                      style={{
                        width: `${swatch.percent}%`,
                        backgroundColor: swatch.hex,
                      }}
                    />
                  ))}
                </div>

                <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
                  {colorPalette.map((swatch) => (
                    <li key={swatch.colorKey} className="inline-flex items-center gap-2 text-xs">
                      <span
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                          swatch.isLight ? 'ring-1 ring-inset ring-rack-border' : ''
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                        aria-hidden="true"
                      />
                      <span className="font-medium text-rack-text">{swatch.label}</span>
                      <span className="tabular-nums text-rack-muted">{swatch.count}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
