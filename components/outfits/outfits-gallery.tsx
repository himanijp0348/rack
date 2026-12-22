'use client';

import { Instrument_Serif, Manrope } from 'next/font/google';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useRef, useState } from 'react';
import { filterAndSortOutfits } from '@/lib/outfits/outfits-utils';
import { useStableSignedUrlMap } from '@/lib/storage/client-signed-url-cache';
import { createClient } from '@/lib/supabase/client';
import type { OutfitSortOption, OutfitWithItems } from '@/types/clothing';
import './outfits.css';
import { OutfitCard } from './outfit-card';
import { DeleteOutfitModal, RenameOutfitModal } from './outfit-modals';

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

type OutfitsTab = 'all' | 'favorites';

interface OutfitsGalleryProps {
  userId: string;
  initialOutfits: OutfitWithItems[];
  signedUrlMap: Record<string, string>;
  outfitsSchemaReady: boolean;
}

export function OutfitsGallery({
  userId,
  initialOutfits,
  signedUrlMap: serverSignedUrlMap,
  outfitsSchemaReady,
}: OutfitsGalleryProps) {
  const router = useRouter();
  const { signedUrlMap, handleImageError } = useStableSignedUrlMap(
    userId,
    serverSignedUrlMap
  );

  const [outfits, setOutfits] = useState<OutfitWithItems[]>(initialOutfits);
  const [activeTab, setActiveTab] = useState<OutfitsTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<OutfitSortOption>('newest');

  const [pendingFavoriteIds, setPendingFavoriteIds] = useState<Record<string, boolean>>({});
  const [duplicatingIds, setDuplicatingIds] = useState<Record<string, boolean>>({});
  const [renamingOutfit, setRenamingOutfit] = useState<OutfitWithItems | null>(null);
  const [deletingOutfit, setDeletingOutfit] = useState<OutfitWithItems | null>(null);
  const [actionNotice, setActionNotice] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const pendingFavRef = useRef<Set<string>>(new Set());
  const pendingDupRef = useRef<Set<string>>(new Set());

  const favoritesCount = useMemo(
    () => outfits.filter((o) => o.is_favorite).length,
    [outfits]
  );

  const displayedOutfits = useMemo(
    () =>
      filterAndSortOutfits(outfits, {
        tab: activeTab,
        searchQuery,
        sortBy,
      }),
    [outfits, activeTab, searchQuery, sortBy]
  );

  const handleToggleFavorite = useCallback(
    async (outfit: OutfitWithItems) => {
      if (pendingFavRef.current.has(outfit.id)) return;
      pendingFavRef.current.add(outfit.id);
      setPendingFavoriteIds((prev) => ({ ...prev, [outfit.id]: true }));
      setActionNotice(null);

      const nextFavorite = !outfit.is_favorite;

      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from('outfits')
          .update({ is_favorite: nextFavorite })
          .eq('id', outfit.id)
          .select('id, is_favorite, updated_at')
          .single();

        if (error || !data) {
          setActionNotice({
            type: 'error',
            message: error?.message || 'Unable to update favourite status right now.',
          });
          return;
        }

        setOutfits((prev) =>
          prev.map((entry) =>
            entry.id === outfit.id
              ? {
                  ...entry,
                  is_favorite: Boolean(data.is_favorite),
                  updated_at: data.updated_at ?? entry.updated_at,
                }
              : entry
          )
        );
      } catch (err: unknown) {
        setActionNotice({
          type: 'error',
          message: err instanceof Error ? err.message : 'Unable to update favourite status.',
        });
      } finally {
        pendingFavRef.current.delete(outfit.id);
        setPendingFavoriteIds((prev) => {
          const next = { ...prev };
          delete next[outfit.id];
          return next;
        });
      }
    },
    []
  );

  const handleRenameSubmit = useCallback(
    async (outfit: OutfitWithItems, trimmedName: string): Promise<string | null> => {
      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from('outfits')
          .update({ name: trimmedName })
          .eq('id', outfit.id)
          .select('id, name, updated_at')
          .single();

        if (error || !data) {
          return error?.message || 'Unable to rename outfit right now.';
        }

        setOutfits((prev) =>
          prev.map((entry) =>
            entry.id === outfit.id
              ? { ...entry, name: data.name, updated_at: data.updated_at ?? entry.updated_at }
              : entry
          )
        );
        setActionNotice({
          type: 'success',
          message: `Renamed outfit to "${data.name}".`,
        });
        router.refresh();
        return null;
      } catch (err: unknown) {
        return err instanceof Error ? err.message : 'Unable to rename outfit.';
      }
    },
    [router]
  );

  const handleDuplicate = useCallback(
    async (outfit: OutfitWithItems) => {
      if (pendingDupRef.current.has(outfit.id)) return;
      pendingDupRef.current.add(outfit.id);
      setDuplicatingIds((prev) => ({ ...prev, [outfit.id]: true }));
      setActionNotice(null);

      try {
        const supabase = createClient();
        const duplicateName = `${outfit.name} — Copy`;

        const { data: newOutfitId, error: rpcError } = await supabase.rpc('duplicate_outfit', {
          p_source_outfit_id: outfit.id,
          p_new_name: duplicateName,
        });

        if (rpcError || !newOutfitId) {
          setActionNotice({
            type: 'error',
            message: rpcError?.message || 'Unable to duplicate outfit right now.',
          });
          return;
        }

        const { data: createdOutfit, error: fetchError } = await supabase
          .from('outfits')
          .select('*')
          .eq('id', newOutfitId)
          .single();

        const { data: createdItems } = await supabase
          .from('outfit_items')
          .select('*')
          .eq('outfit_id', newOutfitId)
          .order('layer_order', { ascending: true });

        if (fetchError || !createdOutfit) {
          router.refresh();
          setActionNotice({
            type: 'success',
            message: `Created "${duplicateName}".`,
          });
          return;
        }

        const sourceItemsById = new Map(
          outfit.items.map((entry) => [entry.item_id, entry.item])
        );
        const hydratedNewOutfit: OutfitWithItems = {
          ...(createdOutfit as OutfitWithItems),
          style_tags: Array.isArray(createdOutfit.style_tags) ? createdOutfit.style_tags : [],
          items: (createdItems ?? []).map((row) => ({
            id: row.id,
            outfit_id: row.outfit_id,
            item_id: row.item_id,
            position_x: Number(row.position_x),
            position_y: Number(row.position_y),
            width: Number(row.width),
            height: Number(row.height),
            rotation: Number(row.rotation),
            layer_order: Number(row.layer_order),
            item: sourceItemsById.get(row.item_id) ?? null,
          })),
        };

        setOutfits((prev) => [hydratedNewOutfit, ...prev]);
        setActionNotice({
          type: 'success',
          message: `Duplicated as "${hydratedNewOutfit.name}".`,
        });
        router.refresh();
      } catch (err: unknown) {
        setActionNotice({
          type: 'error',
          message: err instanceof Error ? err.message : 'Unable to duplicate outfit.',
        });
      } finally {
        pendingDupRef.current.delete(outfit.id);
        setDuplicatingIds((prev) => {
          const next = { ...prev };
          delete next[outfit.id];
          return next;
        });
      }
    },
    [router]
  );

  const handleDeleteConfirm = useCallback(
    async (outfit: OutfitWithItems): Promise<string | null> => {
      try {
        const supabase = createClient();
        const { error } = await supabase.from('outfits').delete().eq('id', outfit.id);

        if (error) {
          return error.message || 'Unable to delete outfit right now.';
        }

        setOutfits((prev) => prev.filter((entry) => entry.id !== outfit.id));
        setActionNotice({
          type: 'success',
          message: `Deleted "${outfit.name}". Wardrobe items remain untouched.`,
        });
        router.refresh();
        return null;
      } catch (err: unknown) {
        return err instanceof Error ? err.message : 'Unable to delete outfit.';
      }
    },
    [router]
  );

  return (
    <div className={`${manrope.className} w-full space-y-5`}>
      {/* ── Editorial Page Header ─────────────────────────────────── */}
      <header className="flex flex-col justify-between gap-4 border-b border-rack-border/80 pb-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h1
            className={`${instrumentSerif.className} outfit-serif-display text-[clamp(2.1rem,3.4vw,2.85rem)] font-normal leading-[1.06] tracking-[-0.02em] text-rack-text sm:whitespace-nowrap`}
          >
            Your outfits.
          </h1>
          <p className="mt-1 text-sm text-rack-muted">
            Good style starts with what you own.
          </p>
        </div>

        <Link
          href="/outfits/new"
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-rack-accent px-5 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover"
        >
          <svg
            className="h-4 w-4 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
          </svg>
          <span>Create outfit</span>
        </Link>
      </header>

      {/* ── Schema Setup Notice (before migration is run) ─────────── */}
      {!outfitsSchemaReady && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900"
        >
          <p className="font-semibold">Outfits database migration required</p>
          <p className="mt-1">
            Run <code className="rounded bg-amber-100 px-1 py-0.5">supabase/migrations/20261206_add_outfits_tables.sql</code> in
            your Supabase SQL Editor to enable saving, editing, favouriting, and duplicating outfits.
          </p>
        </div>
      )}

      {/* ── Action Feedback Banner ────────────────────────────────── */}
      {actionNotice && (
        <div
          role={actionNotice.type === 'error' ? 'alert' : 'status'}
          className={[
            'flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-xs',
            actionNotice.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800',
          ].join(' ')}
        >
          <span>{actionNotice.message}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="cursor-pointer font-medium opacity-80 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ── Tabs, Search & Sort Controls ──────────────────────────── */}
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        {/* All outfits / Favourites tabs */}
        <div className="inline-flex w-fit items-center gap-1 rounded-lg border border-rack-border bg-rack-surface p-1">
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            aria-pressed={activeTab === 'all'}
            className={[
              'inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
              activeTab === 'all'
                ? 'bg-rack-accent text-white'
                : 'text-rack-muted hover:text-rack-text',
            ].join(' ')}
          >
            <span>All outfits</span>
            <span
              className={[
                'rounded-full px-1.5 py-0.5 text-[10px] leading-none',
                activeTab === 'all'
                  ? 'bg-white/20 text-white'
                  : 'bg-rack-bg text-rack-muted',
              ].join(' ')}
            >
              {outfits.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('favorites')}
            aria-pressed={activeTab === 'favorites'}
            className={[
              'inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
              activeTab === 'favorites'
                ? 'bg-rack-accent text-white'
                : 'text-rack-muted hover:text-rack-text',
            ].join(' ')}
          >
            <span>Favourites</span>
            <span
              className={[
                'rounded-full px-1.5 py-0.5 text-[10px] leading-none',
                activeTab === 'favorites'
                  ? 'bg-white/20 text-white'
                  : 'bg-rack-bg text-rack-muted',
              ].join(' ')}
            >
              {favoritesCount}
            </span>
          </button>
        </div>

        {/* Search + Sort */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative min-w-0 sm:w-72">
            <svg
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-rack-muted"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.75}
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m21 21-4.35-4.35M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z"
              />
            </svg>
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search name, occasion, or style..."
              aria-label="Search outfits"
              className="h-9 w-full rounded-lg border border-rack-border bg-rack-surface pl-9 pr-3 text-xs text-rack-text placeholder:text-rack-muted focus:border-rack-accent focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="outfits-sort-select" className="text-xs text-rack-muted">
              Sort
            </label>
            <select
              id="outfits-sort-select"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as OutfitSortOption)}
              className="h-9 cursor-pointer rounded-lg border border-rack-border bg-rack-surface px-2.5 text-xs font-medium text-rack-text focus:border-rack-accent focus:outline-none"
            >
              <option value="newest">Newest</option>
              <option value="oldest">Oldest</option>
              <option value="alpha-asc">Alphabetical (A–Z)</option>
              <option value="alpha-desc">Alphabetical (Z–A)</option>
            </select>
          </div>
        </div>
      </div>

      {/* ── Lookbook Grid / Empty / No-Results States ─────────────── */}
      {outfits.length === 0 ? (
        <div className="rounded-xl border border-rack-border bg-rack-surface px-6 py-16 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rack-bg text-rack-muted">
            <svg
              className="h-6 w-6"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m12 3 8 4.5-8 4.5L4 7.5 12 3ZM4 12l8 4.5 8-4.5M4 16.5l8 4.5 8-4.5"
              />
            </svg>
          </div>
          <p className="mt-4 text-sm font-medium text-rack-text">No outfits yet.</p>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-rack-muted">
            Combine pieces from your wardrobe into wearable looks for everyday wear, work, or
            special occasions.
          </p>
          <Link
            href="/outfits/new"
            className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-rack-accent px-5 text-xs font-medium text-white transition-colors hover:bg-rack-accent-hover"
          >
            + Create your first outfit
          </Link>
        </div>
      ) : displayedOutfits.length === 0 ? (
        <div className="rounded-xl border border-rack-border bg-rack-surface px-6 py-14 text-center">
          <p className="text-sm font-medium text-rack-text">
            {activeTab === 'favorites' && !searchQuery.trim()
              ? 'No favourite outfits yet.'
              : 'No outfits match your search.'}
          </p>
          <p className="mt-1 text-xs text-rack-muted">
            {activeTab === 'favorites' && !searchQuery.trim()
              ? 'Tap the heart on any lookbook card to save it here.'
              : 'Try a different outfit name, occasion, or style tag.'}
          </p>
          {searchQuery.trim() ? (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-4 inline-flex h-9 cursor-pointer items-center justify-center rounded-lg border border-rack-border bg-rack-bg px-4 text-xs font-medium text-rack-text transition-colors hover:border-rack-accent/50"
            >
              Clear search
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className="mt-4 inline-flex h-9 cursor-pointer items-center justify-center rounded-lg border border-rack-border bg-rack-bg px-4 text-xs font-medium text-rack-text transition-colors hover:border-rack-accent/50"
            >
              View all outfits
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {displayedOutfits.map((outfit, index) => (
            <OutfitCard
              key={outfit.id}
              outfit={outfit}
              signedUrlMap={signedUrlMap}
              eager={index < 4}
              isFavoritePending={Boolean(pendingFavoriteIds[outfit.id])}
              isDuplicating={Boolean(duplicatingIds[outfit.id])}
              onToggleFavorite={handleToggleFavorite}
              onRename={setRenamingOutfit}
              onDuplicate={handleDuplicate}
              onDelete={setDeletingOutfit}
              onImageError={handleImageError}
            />
          ))}
        </div>
      )}

      {/* Modals */}
      <RenameOutfitModal
        outfit={renamingOutfit}
        onClose={() => setRenamingOutfit(null)}
        onSubmit={handleRenameSubmit}
      />

      <DeleteOutfitModal
        outfit={deletingOutfit}
        onClose={() => setDeletingOutfit(null)}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
