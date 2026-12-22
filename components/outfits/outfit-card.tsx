'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { formatOutfitTagLabel } from '@/lib/constants/outfits';
import type { OutfitWithItems } from '@/types/clothing';
import { OutfitPreview } from './outfit-preview';

interface OutfitCardProps {
  outfit: OutfitWithItems;
  signedUrlMap: Record<string, string>;
  eager?: boolean;
  isFavoritePending: boolean;
  isDuplicating: boolean;
  onToggleFavorite: (outfit: OutfitWithItems) => void;
  onRename: (outfit: OutfitWithItems) => void;
  onDuplicate: (outfit: OutfitWithItems) => void;
  onDelete: (outfit: OutfitWithItems) => void;
  onImageError?: (storagePath: string, failedUrl: string) => void;
}

export function OutfitCard({
  outfit,
  signedUrlMap,
  eager = false,
  isFavoritePending,
  isDuplicating,
  onToggleFavorite,
  onRename,
  onDuplicate,
  onDelete,
  onImageError,
}: OutfitCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const handlePointerDown = (event: globalThis.MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const pieceCount = outfit.items.length;
  const visibleTags = [
    ...(outfit.occasion ? [formatOutfitTagLabel(outfit.occasion)] : []),
    ...(outfit.style_tags ?? []).map((tag) => formatOutfitTagLabel(tag)),
  ].filter(Boolean);

  const displayedTags = visibleTags.slice(0, 3);
  const overflowCount = Math.max(0, visibleTags.length - displayedTags.length);

  const handleFavoriteClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    onToggleFavorite(outfit);
  };

  return (
    <article className="group relative flex flex-col rounded-xl border border-rack-border bg-rack-surface transition-colors hover:border-rack-accent/45">
      {/* Top Preview + Floating Favourite Heart */}
      <div className="relative overflow-hidden rounded-t-xl border-b border-rack-border/75">
        <Link
          href={`/outfits/${outfit.id}/edit`}
          className="block focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-rack-accent"
          aria-label={`Edit ${outfit.name}`}
        >
          <OutfitPreview
            items={outfit.items}
            signedUrlMap={signedUrlMap}
            eagerImages={eager}
            onImageError={onImageError}
            compactEmpty
            emptyTitle="No pieces left"
            emptySubtitle="Garments from this outfit were deleted."
          />
        </Link>

        <button
          type="button"
          onClick={handleFavoriteClick}
          disabled={isFavoritePending}
          aria-pressed={outfit.is_favorite}
          aria-label={
            outfit.is_favorite
              ? `Remove ${outfit.name} from favourites`
              : `Add ${outfit.name} to favourites`
          }
          title={outfit.is_favorite ? 'Remove from favourites' : 'Add to favourites'}
          className={[
            'absolute right-2.5 top-2.5 z-10 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-rack-border/90 bg-rack-surface/95 shadow-xs backdrop-blur-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rack-accent disabled:cursor-wait disabled:opacity-70',
            outfit.is_favorite
              ? 'text-rack-accent'
              : 'text-rack-muted hover:border-rack-accent/50 hover:text-rack-accent',
          ].join(' ')}
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill={outfit.is_favorite ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth={1.75}
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z"
            />
          </svg>
        </button>
      </div>

      {/* Metadata Footer */}
      <div className="flex flex-1 flex-col justify-between gap-2.5 p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              href={`/outfits/${outfit.id}/edit`}
              className="block truncate text-sm font-semibold text-rack-text transition-colors hover:text-rack-accent"
            >
              {outfit.name}
            </Link>
            <p className="mt-0.5 text-xs text-rack-muted">
              {pieceCount === 1 ? '1 piece' : `${pieceCount} pieces`}
            </p>
          </div>

          {/* Three-dot contextual menu */}
          <div ref={menuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={`Actions for ${outfit.name}`}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-rack-muted transition-colors hover:bg-rack-bg hover:text-rack-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rack-accent"
            >
              <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="5.5" r="1.5" />
                <circle cx="12" cy="12" r="1.5" />
                <circle cx="12" cy="18.5" r="1.5" />
              </svg>
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-8 z-30 w-40 rounded-lg border border-rack-border bg-rack-surface py-1 shadow-lg"
              >
                <Link
                  href={`/outfits/${outfit.id}/edit`}
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  className="block w-full px-3 py-1.5 text-left text-xs font-medium text-rack-text transition-colors hover:bg-rack-bg"
                >
                  Edit outfit
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onRename(outfit);
                  }}
                  className="block w-full cursor-pointer px-3 py-1.5 text-left text-xs font-medium text-rack-text transition-colors hover:bg-rack-bg"
                >
                  Rename outfit
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={isDuplicating}
                  onClick={() => {
                    setMenuOpen(false);
                    onDuplicate(outfit);
                  }}
                  className="block w-full cursor-pointer px-3 py-1.5 text-left text-xs font-medium text-rack-text transition-colors hover:bg-rack-bg disabled:cursor-wait disabled:opacity-60"
                >
                  {isDuplicating ? 'Duplicating...' : 'Duplicate outfit'}
                </button>
                <div className="my-1 h-px bg-rack-border/80" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete(outfit);
                  }}
                  className="block w-full cursor-pointer px-3 py-1.5 text-left text-xs font-medium text-red-700 transition-colors hover:bg-red-50"
                >
                  Delete outfit
                </button>
              </div>
            )}
          </div>
        </div>

        {displayedTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {displayedTags.map((tag, index) => (
              <span
                key={`${tag}-${index}`}
                className="inline-flex items-center rounded-md bg-rack-bg px-2 py-0.5 text-[11px] font-medium text-rack-muted"
              >
                {tag}
              </span>
            ))}
            {overflowCount > 0 && (
              <span className="text-[11px] text-rack-muted">+{overflowCount}</span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
