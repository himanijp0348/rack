'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import type { WardrobeCollection, WardrobeItem } from '@/types/clothing';

interface CollectionCardProps {
  collection: WardrobeCollection;
  previewItems: WardrobeItem[];
  activeItemCount: number;
  signedUrlMap: Record<string, string>;
  eager?: boolean;
  onOpen: (collectionId: string) => void;
  onRename: (collection: WardrobeCollection) => void;
  onDelete: (collection: WardrobeCollection) => void;
  onImageError?: (storagePath: string, failedUrl: string) => void;
}

export function CollectionCard({
  collection,
  previewItems,
  activeItemCount,
  signedUrlMap,
  eager = false,
  onOpen,
  onRename,
  onDelete,
  onImageError,
}: CollectionCardProps) {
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

  const handleCardKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onOpen(collection.id);
    }
  };

  const handleMenuToggle = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    setMenuOpen((prev) => !prev);
  };

  const slots = [0, 1, 2, 3];

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onOpen(collection.id)}
      onKeyDown={handleCardKeyDown}
      className="group relative flex cursor-pointer flex-col rounded-xl border border-rack-border bg-rack-surface transition-colors hover:border-rack-accent/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rack-accent"
    >
      {/* 2x2 Collage Preview */}
      <div className="aspect-[4/3] w-full overflow-hidden rounded-t-xl border-b border-rack-border/70 bg-[#F4F1EC] p-2">
        {previewItems.length === 0 ? (
          <div className="flex h-full w-full flex-col items-center justify-center rounded-lg border border-dashed border-rack-border/80 bg-rack-bg/70 text-rack-muted">
            <svg
              className="h-6 w-6 opacity-70"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M2.25 12.75V12A2.25 2.25 0 0 1 4.5 9.75h15A2.25 2.25 0 0 1 21.75 12v.75m-8.69-6.44-2.12-2.12a1.5 1.5 0 0 0-1.061-.44H4.5A2.25 2.25 0 0 0 2.25 6v12a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9a2.25 2.25 0 0 0-2.25-2.25h-5.379a1.5 1.5 0 0 1-1.06-.44Z"
              />
            </svg>
            <span className="mt-1.5 text-[11px]">Empty collection</span>
          </div>
        ) : (
          <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-1.5">
            {slots.map((slotIndex) => {
              const slotItem = previewItems[slotIndex];
              const imageUrl = slotItem ? signedUrlMap[slotItem.image_url] ?? '' : '';

              return (
                <div
                  key={slotItem ? slotItem.id : `empty-slot-${slotIndex}`}
                  className="relative flex items-center justify-center overflow-hidden rounded-md bg-rack-surface"
                >
                  {slotItem && imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imageUrl}
                      alt={slotItem.item_name}
                      decoding="async"
                      loading={eager ? undefined : 'lazy'}
                      onError={() => onImageError?.(slotItem.image_url, imageUrl)}
                      className="h-full w-full object-contain p-1.5 transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="h-full w-full bg-rack-bg/50" />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer Info & Contextual Menu */}
      <div className="flex items-start justify-between gap-2 p-3.5">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-medium text-rack-text transition-colors group-hover:text-rack-accent">
            {collection.name}
          </h3>
          <p className="mt-0.5 text-xs tabular-nums text-rack-muted">
            {activeItemCount} {activeItemCount === 1 ? 'item' : 'items'}
          </p>
        </div>

        <div ref={menuRef} className="relative shrink-0">
          <button
            type="button"
            onClick={handleMenuToggle}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
            }}
            aria-label={`Collection actions for ${collection.name}`}
            aria-expanded={menuOpen}
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-rack-muted transition-colors hover:bg-rack-bg hover:text-rack-text"
          >
            <svg
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.75}
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 6.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 12.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 18.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5Z"
              />
            </svg>
          </button>

          {menuOpen && (
            <div
              role="menu"
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 bottom-8 z-20 w-44 rounded-lg border border-rack-border bg-rack-surface py-1 shadow-lg"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onRename(collection);
                }}
                className="flex w-full cursor-pointer items-center px-3 py-2 text-left text-xs text-rack-text transition-colors hover:bg-rack-bg"
              >
                Rename collection
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onDelete(collection);
                }}
                className="flex w-full cursor-pointer items-center px-3 py-2 text-left text-xs text-red-600 transition-colors hover:bg-red-50"
              >
                Delete collection
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
