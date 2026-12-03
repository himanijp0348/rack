'use client';

import { useSyncExternalStore } from 'react';
import type { WardrobeViewMode } from '@/components/wardrobe/wardrobe-utils';

const emptySubscribe = () => () => {};

function getStoredViewMode(): WardrobeViewMode {
  if (typeof window === 'undefined') return 'grid';
  const stored = window.localStorage.getItem('rack:wardrobe:view-mode');
  if (stored === 'grid' || stored === 'compact' || stored === 'list') {
    return stored;
  }
  return 'grid';
}

const getServerViewMode = (): WardrobeViewMode => 'grid';

export default function WardrobeLoading() {
  const viewMode = useSyncExternalStore(
    emptySubscribe,
    getStoredViewMode,
    getServerViewMode
  );

  return (
    <div
      className="w-full animate-pulse space-y-6"
      aria-busy="true"
      aria-label="Loading wardrobe"
    >
      {/* Header skeleton */}
      <div className="flex flex-col justify-between gap-4 border-b border-rack-border/80 pb-5 sm:flex-row sm:items-end">
        <div className="space-y-2">
          <div className="h-9 w-48 rounded bg-rack-border/70" />
          <div className="h-3.5 w-56 rounded bg-rack-border/50" />
        </div>
        <div className="h-11 w-28 rounded-lg bg-rack-border/70" />
      </div>

      {/* Category pills skeleton */}
      <div className="flex flex-wrap gap-2">
        {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
          <div key={idx} className="h-7 w-20 rounded-full bg-rack-border/50" />
        ))}
      </div>

      {/* Toolbar skeleton */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 gap-2.5">
          <div className="h-9 w-64 rounded-lg bg-rack-border/60" />
          <div className="h-9 w-24 rounded-lg bg-rack-border/50" />
          <div className="h-9 w-20 rounded-lg bg-rack-border/50" />
        </div>
        <div className="flex gap-2.5">
          <div className="h-9 w-28 rounded-lg bg-rack-border/50" />
          <div className="h-9 w-24 rounded-lg bg-rack-border/50" />
        </div>
      </div>

      {/* Items skeleton matching saved view mode */}
      {viewMode === 'list' ? (
        <div className="divide-y divide-rack-border overflow-hidden rounded-xl border border-rack-border bg-rack-surface">
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <div key={idx} className="flex items-center gap-4 px-4 py-3">
              <div className="h-16 w-14 rounded-md bg-rack-bg" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-44 rounded bg-rack-border/70" />
                <div className="h-3 w-28 rounded bg-rack-border/50" />
              </div>
              <div className="h-7 w-7 rounded-full bg-rack-border/50" />
            </div>
          ))}
        </div>
      ) : viewMode === 'compact' ? (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 xl:grid-cols-8">
          {Array.from({ length: 16 }).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-lg border border-rack-border bg-rack-surface"
            >
              <div className="aspect-square w-full bg-rack-bg" />
              <div className="p-2">
                <div className="h-3 w-3/4 rounded bg-rack-border/60" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 xl:gap-5">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-lg border border-rack-border bg-rack-surface"
            >
              <div className="aspect-[4/5] w-full bg-rack-bg" />
              <div className="space-y-2 p-3.5">
                <div className="h-3.5 w-4/5 rounded bg-rack-border/70" />
                <div className="h-3 w-1/2 rounded bg-rack-border/50" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
