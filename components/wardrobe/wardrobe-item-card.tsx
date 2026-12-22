'use client';

import type { KeyboardEvent, MouseEvent } from 'react';
import { getCategoryStyle } from '@/lib/constants/category-colors';
import type { WardrobeItem } from '@/types/clothing';
import type { WardrobeViewMode } from './wardrobe-utils';

interface WardrobeItemCardProps {
  item: WardrobeItem;
  imageUrl: string;
  viewMode: WardrobeViewMode;
  eager?: boolean;
  isFavoritePending: boolean;
  isRemovePending?: boolean;
  onToggleFavorite: (item: WardrobeItem) => void;
  onSelectItem: (item: WardrobeItem, triggerEl: HTMLElement | null) => void;
  onRemoveFromCollection?: (item: WardrobeItem) => void;
  onImageError?: (storagePath: string, failedUrl: string) => void;
}

function FavoriteButton({
  isFavorite,
  itemName,
  disabled,
  compact = false,
  onToggle,
}: {
  isFavorite: boolean;
  itemName: string;
  disabled: boolean;
  compact?: boolean;
  onToggle: () => void;
}) {
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onToggle();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.stopPropagation();
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      disabled={disabled}
      aria-pressed={isFavorite}
      aria-label={isFavorite ? `Remove ${itemName} from favourites` : `Add ${itemName} to favourites`}
      title={isFavorite ? 'Remove from favourites' : 'Add to favourites'}
      className={[
        'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full border border-rack-border/80 bg-rack-surface/90 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rack-accent disabled:cursor-wait disabled:opacity-70',
        compact ? 'h-6 w-6' : 'h-7 w-7',
        isFavorite
          ? 'text-rack-accent hover:bg-rack-surface'
          : 'text-rack-muted hover:border-rack-accent/50 hover:text-rack-accent',
      ].join(' ')}
    >
      <svg
        className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'}
        viewBox="0 0 24 24"
        fill={isFavorite ? 'currentColor' : 'none'}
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
  );
}

function RemoveCollectionButton({
  itemName,
  disabled,
  compact = false,
  onRemove,
}: {
  itemName: string;
  disabled: boolean;
  compact?: boolean;
  onRemove: () => void;
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onRemove();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') e.stopPropagation();
      }}
      disabled={disabled}
      aria-label={`Remove ${itemName} from collection`}
      title="Remove from collection"
      className={[
        'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full border border-rack-border/80 bg-rack-surface/90 text-rack-muted transition-colors hover:border-red-300 hover:text-red-600 disabled:cursor-wait disabled:opacity-60',
        compact ? 'h-6 w-6' : 'h-7 w-7',
      ].join(' ')}
    >
      <svg
        className={compact ? 'h-3 w-3' : 'h-3.5 w-3.5'}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
      </svg>
    </button>
  );
}

export function WardrobeItemCard({
  item,
  imageUrl,
  viewMode,
  eager = false,
  isFavoritePending,
  isRemovePending = false,
  onToggleFavorite,
  onSelectItem,
  onRemoveFromCollection,
  onImageError,
}: WardrobeItemCardProps) {
  const categoryStyle = getCategoryStyle(item.category);

  const handleCardKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelectItem(item, event.currentTarget);
    }
  };

  if (viewMode === 'list') {
    return (
      <article
        role="button"
        tabIndex={0}
        onClick={(e) => onSelectItem(item, e.currentTarget)}
        onKeyDown={handleCardKeyDown}
        className="flex cursor-pointer items-center gap-4 px-4 py-3 text-left transition-colors hover:bg-rack-bg/60 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-rack-accent"
      >
        <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-md border border-rack-border/70 bg-rack-bg">
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageUrl}
              alt={item.item_name}
              decoding="async"
              loading={eager ? undefined : 'lazy'}
              onError={() => onImageError?.(item.image_url, imageUrl)}
              className="h-full w-full object-contain p-1"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[10px] text-rack-muted">
              —
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-medium text-rack-text">
            {item.item_name}
          </h3>
          <p className="mt-0.5 truncate text-xs capitalize text-rack-muted">
            {item.primary_color} • {item.item_type}
          </p>
        </div>

        <div className="hidden items-center gap-2 sm:flex">
          <span
            className="rounded-full px-2.5 py-0.5 text-[11px] font-medium"
            style={{
              backgroundColor: categoryStyle.bgHex,
              color: categoryStyle.textHex,
            }}
          >
            {categoryStyle.label}
          </span>
        </div>

        <div className="hidden max-w-[220px] flex-wrap justify-end gap-1.5 md:flex">
          {item.styles?.slice(0, 2).map((style) => (
            <span
              key={style}
              className="rounded bg-rack-bg px-2 py-0.5 text-[10.5px] font-medium capitalize text-rack-text"
            >
              {style}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <FavoriteButton
            isFavorite={item.is_favorite}
            itemName={item.item_name}
            disabled={isFavoritePending}
            onToggle={() => onToggleFavorite(item)}
          />
          {onRemoveFromCollection && (
            <RemoveCollectionButton
              itemName={item.item_name}
              disabled={isRemovePending}
              onRemove={() => onRemoveFromCollection(item)}
            />
          )}
        </div>
      </article>
    );
  }

  if (viewMode === 'compact') {
    return (
      <article
        role="button"
        tabIndex={0}
        onClick={(e) => onSelectItem(item, e.currentTarget)}
        onKeyDown={handleCardKeyDown}
        className="group flex cursor-pointer flex-col overflow-hidden rounded-lg border border-rack-border/90 bg-rack-surface text-left transition-colors hover:border-rack-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rack-accent"
      >
        <div className="relative aspect-square w-full shrink-0 overflow-hidden bg-rack-bg">
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageUrl}
              alt={item.item_name}
              decoding="async"
              loading={eager ? undefined : 'lazy'}
              onError={() => onImageError?.(item.image_url, imageUrl)}
              className="h-full w-full object-contain p-2 transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-[11px] text-rack-muted">
              No image
            </div>
          )}

          <div className="absolute top-2 right-2 flex items-center gap-1">
            {onRemoveFromCollection && (
              <RemoveCollectionButton
                itemName={item.item_name}
                disabled={isRemovePending}
                compact
                onRemove={() => onRemoveFromCollection(item)}
              />
            )}
            <FavoriteButton
              isFavorite={item.is_favorite}
              itemName={item.item_name}
              disabled={isFavoritePending}
              compact
              onToggle={() => onToggleFavorite(item)}
            />
          </div>
        </div>

        <div className="px-2.5 py-2">
          <h3 className="truncate text-xs font-medium text-rack-text">
            {item.item_name}
          </h3>
        </div>
      </article>
    );
  }

  // Default Grid view (5-column desktop, strict 4:5 image box, aligned metadata)
  return (
    <article
      role="button"
      tabIndex={0}
      onClick={(e) => onSelectItem(item, e.currentTarget)}
      onKeyDown={handleCardKeyDown}
      className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-lg border border-rack-border bg-rack-surface text-left transition-colors hover:border-rack-accent/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rack-accent"
    >
      <div className="relative aspect-[4/5] w-full shrink-0 overflow-hidden bg-rack-bg">
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageUrl}
            alt={item.item_name}
            decoding="async"
            loading={eager ? undefined : 'lazy'}
            onError={() => onImageError?.(item.image_url, imageUrl)}
            className="h-full w-full object-contain p-2.5 transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-rack-muted">
            Image unavailable
          </div>
        )}

        {/* Top-left colour-coded category badge */}
        <span
          className="absolute top-2 left-2 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
          style={{
            backgroundColor: categoryStyle.bgHex,
            color: categoryStyle.textHex,
          }}
        >
          {categoryStyle.label}
        </span>

        {/* Top-right actions: Remove from collection (if inside collection) + Favourite */}
        <div className="absolute top-2 right-2 flex items-center gap-1.5">
          {onRemoveFromCollection && (
            <RemoveCollectionButton
              itemName={item.item_name}
              disabled={isRemovePending}
              onRemove={() => onRemoveFromCollection(item)}
            />
          )}
          <FavoriteButton
            isFavorite={item.is_favorite}
            itemName={item.item_name}
            disabled={isFavoritePending}
            onToggle={() => onToggleFavorite(item)}
          />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-3">
        <h3 className="line-clamp-2 min-h-[2.25rem] text-[13px] font-medium leading-[1.35] text-rack-text transition-colors group-hover:text-rack-accent">
          {item.item_name}
        </h3>

        <p className="mt-1 truncate text-[11.5px] capitalize text-rack-muted">
          {item.primary_color} • {item.item_type}
        </p>

        {item.styles && item.styles.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {item.styles.slice(0, 2).map((style) => (
              <span
                key={style}
                className="rounded bg-rack-bg px-1.5 py-0.5 text-[10px] font-medium capitalize text-rack-text"
              >
                {style}
              </span>
            ))}
            {item.styles.length > 2 && (
              <span className="rounded bg-rack-bg px-1.5 py-0.5 text-[10px] font-medium text-rack-muted">
                +{item.styles.length - 2}
              </span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
