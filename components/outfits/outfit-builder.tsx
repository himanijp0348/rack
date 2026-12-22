'use client';

import { Instrument_Serif, Manrope } from 'next/font/google';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  OUTFIT_OCCASIONS,
  OUTFIT_STYLES,
  formatOutfitTagLabel,
} from '@/lib/constants/outfits';
import { getCategoryStyle } from '@/lib/constants/category-colors';
import {
  arrangeOutfitGarments,
  placeNewGarmentInOutfit,
  type GarmentMetricsLookup,
} from '@/lib/outfits/garment-positioning';
import { measureGarmentImageMetrics } from '@/lib/outfits/image-bounds';
import { useStableSignedUrlMap } from '@/lib/storage/client-signed-url-cache';
import { createClient } from '@/lib/supabase/client';
import { formatCategoryLabel, getCategoryTabs } from '@/components/wardrobe/wardrobe-utils';
import type {
  GarmentTransform,
  OutfitCompositionItem,
  OutfitWithItems,
  WardrobeItem,
} from '@/types/clothing';
import './outfits.css';
import { OutfitPreview, type GarmentBoxResizePayload } from './outfit-preview';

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

interface OutfitBuilderProps {
  userId: string;
  mode: 'create' | 'edit';
  initialOutfit?: OutfitWithItems;
  wardrobeItems: WardrobeItem[];
  signedUrlMap: Record<string, string>;
  outfitsSchemaReady: boolean;
}

function buildStateSignature(
  name: string,
  occasion: string,
  styleTags: string[],
  items: OutfitCompositionItem[]
): string {
  const sortedTags = [...styleTags].map((t) => t.trim().toLowerCase()).sort();
  const itemPart = items.map(
    (entry) =>
      `${entry.item_id}:${entry.position_x}:${entry.position_y}:${entry.width}:${entry.height}:${entry.rotation}:${entry.layer_order}`
  );
  return JSON.stringify([name.trim(), occasion.trim().toLowerCase(), sortedTags, itemPart]);
}

export function OutfitBuilder({
  userId,
  mode,
  initialOutfit,
  wardrobeItems,
  signedUrlMap: serverSignedUrlMap,
  outfitsSchemaReady,
}: OutfitBuilderProps) {
  const router = useRouter();
  const { signedUrlMap, handleImageError } = useStableSignedUrlMap(
    userId,
    serverSignedUrlMap
  );

  const itemsById = useMemo(
    () => new Map(wardrobeItems.map((item) => [item.id, item])),
    [wardrobeItems]
  );

  // Only non-archived items are selectable when adding garments to an outfit
  const selectableWardrobeItems = useMemo(
    () => wardrobeItems.filter((item) => !item.is_archived),
    [wardrobeItems]
  );

  const categoryTabs = useMemo(
    () => getCategoryTabs(selectableWardrobeItems),
    [selectableWardrobeItems]
  );

  const initialComposition: OutfitCompositionItem[] = useMemo(
    () => initialOutfit?.items ?? [],
    [initialOutfit]
  );

  const [name, setName] = useState(initialOutfit?.name ?? '');
  const [occasion, setOccasion] = useState(() => {
    const raw = initialOutfit?.occasion ?? '';
    return raw ? raw.trim().toLowerCase() : '';
  });
  const [styleTags, setStyleTags] = useState<string[]>(() => {
    const raw = initialOutfit?.style_tags ?? [];
    return raw.map((t) => t.trim().toLowerCase()).filter(Boolean);
  });
  const [composition, setComposition] = useState<OutfitCompositionItem[]>(initialComposition);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [metricsLookup, setMetricsLookup] = useState<GarmentMetricsLookup>({});

  // Left panel filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  // Form & guard states
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showUnsavedModal, setShowUnsavedModal] = useState(false);

  const metricsLookupRef = useRef<GarmentMetricsLookup>({});
  const newlyAddedEditIdsRef = useRef<Set<string>>(new Set());
  const manualItemIdsRef = useRef<Set<string>>(new Set());
  const allowLeaveRef = useRef(false);

  const initialSignature = useMemo(
    () =>
      buildStateSignature(
        initialOutfit?.name ?? '',
        initialOutfit?.occasion ?? '',
        initialOutfit?.style_tags ?? [],
        initialOutfit?.items ?? []
      ),
    [initialOutfit]
  );

  const currentSignature = useMemo(
    () => buildStateSignature(name, occasion, styleTags, composition),
    [name, occasion, styleTags, composition]
  );

  const isDirty = currentSignature !== initialSignature;

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!isDirty || isSaving || allowLeaveRef.current) return;
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty, isSaving]);

  useEffect(() => {
    if (!selectedItemId || showUnsavedModal) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedItemId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedItemId, showUnsavedModal]);

  const selectedIds = useMemo(
    () => new Set(composition.map((entry) => entry.item_id)),
    [composition]
  );

  const filteredWardrobeItems = useMemo(() => {
    const tokens = searchQuery
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    return selectableWardrobeItems.filter((item) => {
      const cat = (item.category || '').trim().toLowerCase();
      if (selectedCategory !== 'all' && cat !== selectedCategory) {
        return false;
      }

      if (tokens.length > 0) {
        const haystack = [
          item.item_name,
          cat,
          formatCategoryLabel(cat),
          item.item_type,
          item.primary_color,
          ...(item.secondary_colors ?? []),
          ...(item.styles ?? []),
          item.brand ?? '',
        ]
          .join(' ')
          .toLowerCase();

        if (!tokens.every((token) => haystack.includes(token))) {
          return false;
        }
      }

      return true;
    });
  }, [selectableWardrobeItems, selectedCategory, searchQuery]);

  const applyMetricsUpdate = useCallback(
    (itemId: string) => {
      if (manualItemIdsRef.current.has(itemId)) {
        return;
      }

      const canArrangeAllInCreate = mode === 'create' && manualItemIdsRef.current.size === 0;
      const isNewlyAddedUnmoved = newlyAddedEditIdsRef.current.has(itemId);

      // Preserve saved or manually arranged layouts unless garment is newly added or unmoved in create mode
      if (!canArrangeAllInCreate && !isNewlyAddedUnmoved) {
        return;
      }

      setComposition((prev) => {
        if (!prev.some((entry) => entry.item_id === itemId)) {
          return prev;
        }

        if (canArrangeAllInCreate) {
          const orderedItems = prev
            .map((entry) => entry.item ?? itemsById.get(entry.item_id))
            .filter((item): item is WardrobeItem => Boolean(item));
          const arranged = arrangeOutfitGarments(orderedItems, metricsLookupRef.current);
          return arranged.map((transform) => ({
            ...transform,
            item: itemsById.get(transform.item_id) ?? null,
          }));
        }

        const targetItem = itemsById.get(itemId);
        if (!targetItem) return prev;

        const withoutTarget = prev.filter((entry) => entry.item_id !== itemId);
        const existingMap: Record<string, WardrobeItem | null> = {};
        for (const entry of withoutTarget) {
          existingMap[entry.item_id] = entry.item ?? itemsById.get(entry.item_id) ?? null;
        }

        const refined = placeNewGarmentInOutfit(
          targetItem,
          withoutTarget,
          existingMap,
          metricsLookupRef.current
        );

        return prev.map((entry) =>
          entry.item_id === itemId
            ? {
                ...refined,
                item: targetItem,
              }
            : entry
        );
      });
    },
    [itemsById, mode]
  );

  // Measure alpha-channel visible bounds for all garments in preview (supports transparent hit-testing & alignment)
  useEffect(() => {
    let cancelled = false;

    const targets = composition
      .map((entry) => entry.item ?? itemsById.get(entry.item_id))
      .filter((item): item is WardrobeItem => Boolean(item));

    for (const item of targets) {
      const existing = metricsLookupRef.current[item.id];
      if (existing && typeof existing === 'object') {
        continue;
      }

      const imageUrl = signedUrlMap[item.image_url];
      if (!imageUrl) continue;

      void measureGarmentImageMetrics(imageUrl, item.image_url).then((metrics) => {
        if (cancelled || !metrics) return;
        metricsLookupRef.current[item.id] = metrics;
        setMetricsLookup((prev) => ({ ...prev, [item.id]: metrics }));
        applyMetricsUpdate(item.id);
      });
    }

    return () => {
      cancelled = true;
    };
  }, [composition, itemsById, signedUrlMap, applyMetricsUpdate]);

  const handleImageRatioMeasured = useCallback(
    (itemId: string, aspectRatio: number) => {
      if (!Number.isFinite(aspectRatio) || aspectRatio <= 0) return;

      const existing = metricsLookupRef.current[itemId];
      // Do not downgrade already-scanned alpha-bounds metrics back to raw aspect ratio
      if (existing && typeof existing === 'object') return;
      if (typeof existing === 'number' && Math.abs(existing - aspectRatio) < 0.025) {
        return;
      }

      metricsLookupRef.current[itemId] = aspectRatio;
      setMetricsLookup((prev) => ({ ...prev, [itemId]: aspectRatio }));
      applyMetricsUpdate(itemId);
    },
    [applyMetricsUpdate]
  );

  const handleMoveGarment = useCallback(
    (itemId: string, positionX: number, positionY: number) => {
      manualItemIdsRef.current.add(itemId);
      setComposition((prev) =>
        prev.map((entry) =>
          entry.item_id === itemId
            ? {
                ...entry,
                position_x: positionX,
                position_y: positionY,
              }
            : entry
        )
      );
    },
    []
  );

  const handleResizeGarment = useCallback(
    (itemId: string, nextBox: GarmentBoxResizePayload) => {
      manualItemIdsRef.current.add(itemId);
      setComposition((prev) =>
        prev.map((entry) =>
          entry.item_id === itemId
            ? {
                ...entry,
                position_x: nextBox.position_x,
                position_y: nextBox.position_y,
                width: nextBox.width,
                height: nextBox.height,
              }
            : entry
        )
      );
    },
    []
  );

  const handleRotateGarment = useCallback((itemId: string, rotationDeg: number) => {
    manualItemIdsRef.current.add(itemId);
    setComposition((prev) =>
      prev.map((entry) =>
        entry.item_id === itemId
          ? {
              ...entry,
              rotation: rotationDeg,
            }
          : entry
      )
    );
  }, []);

  const handleResetRotation = useCallback((itemId: string) => {
    manualItemIdsRef.current.add(itemId);
    setComposition((prev) =>
      prev.map((entry) =>
        entry.item_id === itemId
          ? {
              ...entry,
              rotation: 0,
            }
          : entry
      )
    );
  }, []);

  const selectedCompositionEntry = useMemo(
    () =>
      selectedItemId
        ? composition.find((entry) => entry.item_id === selectedItemId) ?? null
        : null,
    [composition, selectedItemId]
  );

  const handleToggleItem = useCallback(
    (wardrobeItem: WardrobeItem) => {
      if (wardrobeItem.is_archived) return;
      setFormError(null);

      // Start measuring visible alpha bounds immediately if not yet cached
      const imageUrl = signedUrlMap[wardrobeItem.image_url];
      if (imageUrl && typeof metricsLookupRef.current[wardrobeItem.id] !== 'object') {
        void measureGarmentImageMetrics(imageUrl, wardrobeItem.image_url).then((metrics) => {
          if (!metrics) return;
          metricsLookupRef.current[wardrobeItem.id] = metrics;
          setMetricsLookup((prev) => ({ ...prev, [wardrobeItem.id]: metrics }));
          applyMetricsUpdate(wardrobeItem.id);
        });
      }

      const alreadySelected = selectedIds.has(wardrobeItem.id);
      if (alreadySelected && selectedItemId === wardrobeItem.id) {
        setSelectedItemId(null);
      }

      setComposition((prev) => {
        const exists = prev.some((entry) => entry.item_id === wardrobeItem.id);
        const preserveExistingLayout = mode === 'edit' || manualItemIdsRef.current.size > 0;

        if (exists) {
          newlyAddedEditIdsRef.current.delete(wardrobeItem.id);
          manualItemIdsRef.current.delete(wardrobeItem.id);
          const remaining = prev.filter((entry) => entry.item_id !== wardrobeItem.id);
          if (!preserveExistingLayout) {
            const orderedItems = remaining
              .map((entry) => entry.item ?? itemsById.get(entry.item_id))
              .filter((item): item is WardrobeItem => Boolean(item));
            return arrangeOutfitGarments(orderedItems, metricsLookupRef.current).map(
              (transform) => ({
                ...transform,
                item: itemsById.get(transform.item_id) ?? null,
              })
            );
          }
          // Preserve remaining saved / manually adjusted positions
          return remaining;
        }

        if (!preserveExistingLayout) {
          const orderedItems = [
            ...prev
              .map((entry) => entry.item ?? itemsById.get(entry.item_id))
              .filter((item): item is WardrobeItem => Boolean(item)),
            wardrobeItem,
          ];
          return arrangeOutfitGarments(orderedItems, metricsLookupRef.current).map(
            (transform) => ({
              ...transform,
              item: itemsById.get(transform.item_id) ?? null,
            })
          );
        }

        // Preserve existing saved/manually-adjusted positions and add the new item cleanly
        newlyAddedEditIdsRef.current.add(wardrobeItem.id);
        const existingMap: Record<string, WardrobeItem | null> = {};
        for (const entry of prev) {
          existingMap[entry.item_id] = entry.item ?? itemsById.get(entry.item_id) ?? null;
        }
        const placed = placeNewGarmentInOutfit(
          wardrobeItem,
          prev,
          existingMap,
          metricsLookupRef.current
        );
        return [
          ...prev,
          {
            ...placed,
            item: wardrobeItem,
          },
        ];
      });
    },
    [itemsById, mode, signedUrlMap, applyMetricsUpdate, selectedIds, selectedItemId]
  );

  const handleRemoveCompositionItem = useCallback(
    (itemId: string) => {
      setFormError(null);
      newlyAddedEditIdsRef.current.delete(itemId);
      manualItemIdsRef.current.delete(itemId);

      if (selectedItemId === itemId) {
        setSelectedItemId(null);
      }

      setComposition((prev) => {
        const remaining = prev.filter((entry) => entry.item_id !== itemId);
        const preserveExistingLayout = mode === 'edit' || manualItemIdsRef.current.size > 0;
        if (!preserveExistingLayout) {
          const orderedItems = remaining
            .map((entry) => entry.item ?? itemsById.get(entry.item_id))
            .filter((item): item is WardrobeItem => Boolean(item));
          return arrangeOutfitGarments(orderedItems, metricsLookupRef.current).map(
            (transform) => ({
              ...transform,
              item: itemsById.get(transform.item_id) ?? null,
            })
          );
        }
        return remaining;
      });
    },
    [itemsById, mode, selectedItemId]
  );

  const handleToggleStyleTag = useCallback((tag: string) => {
    const normalized = tag.trim().toLowerCase();
    setStyleTags((prev) =>
      prev.includes(normalized)
        ? prev.filter((entry) => entry !== normalized)
        : [...prev, normalized]
    );
  }, []);

  const handleBackClick = () => {
    if (isSaving) return;
    if (isDirty) {
      setShowUnsavedModal(true);
      return;
    }
    router.push('/outfits');
  };

  const handleSave = async () => {
    if (isSaving) return;

    if (!outfitsSchemaReady) {
      setFormError(
        'Please run supabase/migrations/20261206_add_outfits_tables.sql in Supabase first.'
      );
      return;
    }

    const trimmedName = name.trim();
    if (!trimmedName) {
      setFormError('Please enter an outfit name before saving.');
      return;
    }

    if (trimmedName.length > 100) {
      setFormError('Outfit name must be 100 characters or fewer.');
      return;
    }

    if (composition.length === 0) {
      setFormError('Select at least one clothing item from your wardrobe.');
      return;
    }

    setFormError(null);
    setIsSaving(true);

    const payloadItems: GarmentTransform[] = composition.map((entry) => ({
      item_id: entry.item_id,
      position_x: entry.position_x,
      position_y: entry.position_y,
      width: entry.width,
      height: entry.height,
      rotation: entry.rotation,
      layer_order: entry.layer_order,
    }));

    try {
      const supabase = createClient();

      if (mode === 'create') {
        const { error } = await supabase.rpc('create_outfit_with_items', {
          p_name: trimmedName,
          p_occasion: occasion || null,
          p_style_tags: styleTags,
          p_items: payloadItems,
        });

        if (error) {
          setFormError(error.message || 'Unable to save outfit right now.');
          setIsSaving(false);
          return;
        }
      } else if (initialOutfit) {
        const { error } = await supabase.rpc('update_outfit_with_items', {
          p_outfit_id: initialOutfit.id,
          p_name: trimmedName,
          p_occasion: occasion || null,
          p_style_tags: styleTags,
          p_items: payloadItems,
        });

        if (error) {
          setFormError(error.message || 'Unable to save outfit changes right now.');
          setIsSaving(false);
          return;
        }
      }

      allowLeaveRef.current = true;
      router.push('/outfits');
      router.refresh();
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Unable to save outfit.');
      setIsSaving(false);
    }
  };

  // Preserve custom occasion/style values from saved data if outside preset list
  const occasionOptions = useMemo(() => {
    const preset: string[] = Array.from(OUTFIT_OCCASIONS);
    if (occasion && !preset.includes(occasion)) {
      return [...preset, occasion];
    }
    return preset;
  }, [occasion]);

  const styleOptions = useMemo(() => {
    const preset: string[] = Array.from(OUTFIT_STYLES);
    const extras = styleTags.filter((tag) => !preset.includes(tag));
    return [...preset, ...extras];
  }, [styleTags]);

  return (
    <div className={`${manrope.className} w-full space-y-4`}>
      {/* ── Accessible Builder Header ─────────────────────────────── */}
      <header className="space-y-2.5 border-b border-rack-border/80 pb-4">
        <button
          type="button"
          onClick={handleBackClick}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-rack-muted transition-colors hover:text-rack-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rack-accent"
        >
          <svg
            className="h-3.5 w-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.75}
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
          </svg>
          <span>Back to outfits</span>
        </button>

        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1
                className={`${instrumentSerif.className} outfit-serif-display text-[clamp(2rem,3.2vw,2.7rem)] font-normal leading-[1.06] tracking-[-0.02em] text-rack-text sm:whitespace-nowrap`}
              >
                Create a look.
              </h1>
              {mode === 'edit' && (
                <span className="inline-flex items-center rounded-full border border-rack-border bg-rack-surface px-2.5 py-0.5 text-[11px] font-medium text-rack-muted">
                  Editing outfit
                </span>
              )}
            </div>
            <p className="mt-0.5 text-sm text-rack-muted">Your pieces. Your style.</p>
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-rack-accent px-5 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover disabled:cursor-wait disabled:opacity-70"
          >
            {isSaving ? 'Saving outfit...' : 'Save outfit'}
          </button>
        </div>
      </header>

      {/* ── Schema / Validation Error Banners ─────────────────────── */}
      {!outfitsSchemaReady && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900"
        >
          Run <code className="rounded bg-amber-100 px-1 py-0.5">supabase/migrations/20261206_add_outfits_tables.sql</code> in
          your Supabase SQL Editor before saving outfits.
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700"
        >
          <span>{formError}</span>
          <button
            type="button"
            onClick={() => setFormError(null)}
            className="cursor-pointer font-medium opacity-80 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ── Two-Panel Desktop Styling Workspace (~45% Wardrobe / ~55% Preview) ── */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[45fr_55fr]">
        {/* Left Panel (~45%): Independently Scrollable Wardrobe Picker */}
        <section
          aria-labelledby="builder-wardrobe-heading"
          className="flex flex-col rounded-xl border border-rack-border bg-rack-surface p-4 lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)]"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="builder-wardrobe-heading"
              className="text-sm font-semibold text-rack-text"
            >
              Your wardrobe
            </h2>
            <span className="text-[11px] text-rack-muted">
              {selectableWardrobeItems.length}{' '}
              {selectableWardrobeItems.length === 1 ? 'item' : 'items'}
            </span>
          </div>

          {/* Search input */}
          <div className="relative mt-3">
            <svg
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-rack-muted"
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
              placeholder="Search tops, trousers, colour..."
              aria-label="Search wardrobe items"
              className="h-9 w-full rounded-lg border border-rack-border bg-rack-bg pl-8.5 pr-3 text-xs text-rack-text placeholder:text-rack-muted focus:border-rack-accent focus:bg-rack-surface focus:outline-none"
            />
          </div>

          {/* Category filter pills reusing existing category colour palette when inactive */}
          <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
            {categoryTabs.map((tab) => {
              const isSelected = selectedCategory === tab.key;
              const isAll = tab.key === 'all';
              const categoryStyle = getCategoryStyle(tab.key);

              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setSelectedCategory(tab.key)}
                  aria-pressed={isSelected}
                  style={
                    isSelected || isAll
                      ? undefined
                      : {
                          backgroundColor: categoryStyle.bgHex,
                          color: categoryStyle.textHex,
                        }
                  }
                  className={[
                    'cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all',
                    isSelected
                      ? 'border-rack-accent bg-rack-accent text-white'
                      : isAll
                        ? 'border-rack-border bg-rack-bg text-rack-text hover:border-rack-accent/40'
                        : 'border-transparent hover:brightness-95',
                  ].join(' ')}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Scrollable 4-column compact clothing grid */}
          {selectableWardrobeItems.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-rack-border bg-rack-bg/70 px-4 py-10 text-center">
              <p className="text-sm font-medium text-rack-text">Your wardrobe is empty.</p>
              <p className="mt-1 text-xs text-rack-muted">
                Upload active wardrobe pieces first to build an outfit.
              </p>
              <Link
                href="/wardrobe/add"
                className="mt-3 inline-flex h-9 items-center justify-center rounded-lg bg-rack-accent px-4 text-xs font-medium text-white transition-colors hover:bg-rack-accent-hover"
              >
                + Add clothing item
              </Link>
            </div>
          ) : filteredWardrobeItems.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-rack-border bg-rack-bg/70 px-4 py-10 text-center">
              <p className="text-xs font-medium text-rack-text">No pieces match your filter.</p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                }}
                className="mt-3 inline-flex h-8 cursor-pointer items-center justify-center rounded-lg border border-rack-border bg-rack-surface px-3 text-xs font-medium text-rack-text hover:border-rack-accent/50"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="mt-3.5 min-h-[300px] max-h-[540px] flex-1 overflow-y-auto pr-1 lg:max-h-[calc(100vh-14.5rem)]">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
                {filteredWardrobeItems.map((item, index) => {
                  const isSelected = selectedIds.has(item.id);
                  const imageUrl = signedUrlMap[item.image_url] ?? '';
                  const categoryStyle = getCategoryStyle(item.category);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleToggleItem(item)}
                      aria-pressed={isSelected}
                      title={item.item_name}
                      className={[
                        'group relative flex cursor-pointer flex-col overflow-hidden rounded-lg border text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rack-accent',
                        isSelected
                          ? 'border-rack-accent bg-rack-accent/[0.04] ring-1 ring-rack-accent'
                          : 'border-rack-border bg-rack-surface hover:border-rack-accent/45',
                      ].join(' ')}
                    >
                      <div className="relative aspect-square w-full shrink-0 bg-[#F5F2EE] p-1.5">
                        {imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={imageUrl}
                            alt={item.item_name}
                            decoding="async"
                            loading={index < 8 ? undefined : 'lazy'}
                            onError={() => handleImageError(item.image_url, imageUrl)}
                            onLoad={(event) => {
                              const img = event.currentTarget;
                              if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                                handleImageRatioMeasured(
                                  item.id,
                                  img.naturalWidth / img.naturalHeight
                                );
                              }
                            }}
                            className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center px-1.5 text-center text-[10px] text-rack-muted">
                            No image
                          </div>
                        )}

                        <span
                          aria-hidden="true"
                          className={[
                            'absolute right-1.5 top-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full border transition-colors',
                            isSelected
                              ? 'border-rack-accent bg-rack-accent text-white shadow-xs'
                              : 'border-rack-border/90 bg-rack-surface/90 text-transparent group-hover:border-rack-accent/50',
                          ].join(' ')}
                        >
                          <svg
                            className="h-3 w-3"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={2.2}
                            viewBox="0 0 24 24"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                          </svg>
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col justify-between gap-1 px-2 py-1.5">
                        <p className="truncate text-[11px] font-medium leading-tight text-rack-text">
                          {item.item_name}
                        </p>
                        <div className="flex items-center">
                          <span
                            className="inline-block max-w-full truncate rounded-full px-1.5 py-0.5 text-[10px] font-medium leading-none"
                            style={{
                              backgroundColor: categoryStyle.bgHex,
                              color: categoryStyle.textHex,
                            }}
                          >
                            {categoryStyle.label}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Right Panel (~55%): Prominent Outfit Preview + Compact Thumbnail Strip + Metadata */}
        <section
          aria-labelledby="builder-preview-heading"
          className="space-y-4"
        >
          {/* Outfit Preview Container */}
          <div className="rounded-xl border border-rack-border bg-rack-surface p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 id="builder-preview-heading" className="text-sm font-semibold text-rack-text">
                Outfit preview
              </h2>
              <span className="text-xs text-rack-muted">
                {composition.length === 0
                  ? 'Empty look'
                  : composition.length === 1
                    ? '1 piece styled'
                    : `${composition.length} pieces styled`}
              </span>
            </div>

            <div className="mx-auto w-full max-w-[460px] overflow-hidden rounded-xl border border-rack-border/80">
              <OutfitPreview
                items={composition}
                signedUrlMap={signedUrlMap}
                eagerImages
                onImageError={handleImageError}
                emptyTitle="Style your look"
                emptySubtitle="Select garments from your wardrobe on the left to see them arranged together."
                onImageRatioMeasured={handleImageRatioMeasured}
                interactive
                selectedItemId={selectedItemId}
                metricsLookup={metricsLookup}
                onSelectItem={setSelectedItemId}
                onMoveItem={handleMoveGarment}
                onResizeItem={handleResizeGarment}
                onRotateItem={handleRotateGarment}
              />
            </div>

            {/* Contextual Controls for Selected Garment */}
            {selectedCompositionEntry && (
              <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-rack-border/80 bg-rack-bg/70 px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-rack-text">
                    {(
                      selectedCompositionEntry.item ??
                      itemsById.get(selectedCompositionEntry.item_id)
                    )?.item_name ?? 'Selected garment'}
                  </p>
                  <p className="text-[11px] text-rack-muted">
                    {Math.abs(selectedCompositionEntry.rotation) > 0.05
                      ? `Rotated ${Math.round(selectedCompositionEntry.rotation)}°`
                      : 'Drag corners to resize or top handle to rotate'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleResetRotation(selectedCompositionEntry.item_id)}
                  disabled={Math.abs(selectedCompositionEntry.rotation) <= 0.05}
                  className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-rack-border bg-rack-surface px-2.5 text-[11px] font-medium text-rack-text transition-colors hover:border-rack-accent/50 hover:text-rack-accent disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <svg
                    className="h-3 w-3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.75}
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M9 15 3 9m0 0 6-6M3 9h12a6 6 0 0 1 0 12h-3"
                    />
                  </svg>
                  <span>Reset rotation</span>
                </button>
              </div>
            )}

            {/* Compact Horizontal Thumbnail Strip */}
            <div className="mt-4 border-t border-rack-border/80 pt-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-rack-text">
                  Selected pieces ({composition.length})
                </p>
                {composition.length > 0 && (
                  <p className="text-[11px] text-rack-muted">
                    {selectedItemId
                      ? 'Drag to move, resize corners, or rotate'
                      : 'Click a garment or thumbnail to select'}
                  </p>
                )}
              </div>

              {composition.length === 0 ? (
                <p className="mt-2 text-xs text-rack-muted">
                  No garments selected yet.
                </p>
              ) : (
                <ul className="mt-2 flex items-center gap-2.5 overflow-x-auto pb-1 pr-2 pt-1.5">
                  {composition.map((entry) => {
                    const item = entry.item ?? itemsById.get(entry.item_id) ?? null;
                    const imageUrl = item?.image_url ? signedUrlMap[item.image_url] ?? '' : '';
                    const itemName = item?.item_name ?? 'Unavailable garment';
                    const categoryLabel = item ? formatCategoryLabel(item.category) : 'Removed item';
                    const isSelectedPiece = selectedItemId === entry.item_id;

                    return (
                      <li
                        key={entry.item_id}
                        className="group/thumb relative h-14 w-14 shrink-0"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedItemId(entry.item_id)}
                          aria-pressed={isSelectedPiece}
                          aria-label={`Select ${itemName}`}
                          title={`${itemName} (${categoryLabel})${item?.is_archived ? ' · Archived' : ''}`}
                          className={[
                            'h-full w-full cursor-pointer rounded-lg border bg-[#F5F2EE] p-1 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rack-accent',
                            isSelectedPiece
                              ? 'border-rack-accent bg-rack-accent/[0.06] ring-1 ring-rack-accent'
                              : 'border-rack-border hover:border-rack-accent/50',
                          ].join(' ')}
                        >
                          {imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={imageUrl}
                              alt={itemName}
                              decoding="async"
                              onError={() => {
                                if (item?.image_url) {
                                  handleImageError(item.image_url, imageUrl);
                                }
                              }}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center px-1 text-center text-[9px] text-rack-muted">
                              {itemName}
                            </div>
                          )}
                        </button>

                        {item?.is_archived && (
                          <span
                            title="Archived wardrobe item"
                            aria-label="Archived wardrobe item"
                            className="pointer-events-none absolute bottom-1 left-1 rounded bg-amber-100 px-1 py-0.5 text-[8px] font-semibold uppercase leading-none text-amber-900"
                          >
                            Arch
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            handleRemoveCompositionItem(entry.item_id);
                          }}
                          aria-label={`Remove ${itemName} from outfit`}
                          title={`Remove ${itemName}`}
                          className="absolute -right-1.5 -top-1.5 inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full border border-rack-border bg-rack-surface text-rack-muted shadow-xs transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rack-accent"
                        >
                          <svg
                            className="h-3 w-3"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={2}
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          {/* Outfit Details Metadata Form */}
          <div className="space-y-3.5 rounded-xl border border-rack-border bg-rack-surface p-4 sm:p-5">
            <h2 className="text-sm font-semibold text-rack-text">Outfit details</h2>

            <div>
              <label htmlFor="outfit-name-input" className="block text-xs font-medium text-rack-text">
                Outfit name <span className="text-rack-accent">*</span>
              </label>
              <input
                id="outfit-name-input"
                type="text"
                maxLength={100}
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="e.g. Coffee run, Studio minimal, Rainy day"
                className="mt-1.5 h-10 w-full rounded-lg border border-rack-border bg-rack-bg px-3 text-xs text-rack-text placeholder:text-rack-muted focus:border-rack-accent focus:bg-rack-surface focus:outline-none"
              />
            </div>

            <div>
              <p className="text-xs font-medium text-rack-text">
                Occasion <span className="font-normal text-rack-muted">(optional)</span>
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Select occasion">
                {occasionOptions.map((option) => {
                  const isActive = occasion === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setOccasion((prev) => (prev === option ? '' : option))}
                      aria-pressed={isActive}
                      className={[
                        'cursor-pointer rounded-full border px-3 py-1 text-[11px] font-medium transition-colors',
                        isActive
                          ? 'border-rack-accent bg-rack-accent text-white'
                          : 'border-rack-border bg-rack-bg text-rack-muted hover:border-rack-accent/40 hover:text-rack-text',
                      ].join(' ')}
                    >
                      {formatOutfitTagLabel(option)}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-rack-text">
                Style tags <span className="font-normal text-rack-muted">(optional)</span>
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Select style tags">
                {styleOptions.map((tag) => {
                  const isSelected = styleTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => handleToggleStyleTag(tag)}
                      aria-pressed={isSelected}
                      className={[
                        'cursor-pointer rounded-full border px-3 py-1 text-[11px] font-medium transition-colors',
                        isSelected
                          ? 'border-rack-accent bg-rack-accent text-white'
                          : 'border-rack-border bg-rack-bg text-rack-muted hover:border-rack-accent/40 hover:text-rack-text',
                      ].join(' ')}
                    >
                      {formatOutfitTagLabel(tag)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Unsaved Changes Guard Modal */}
      {showUnsavedModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-rack-text/40 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="unsaved-outfit-modal-title"
          onClick={() => setShowUnsavedModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-rack-border bg-rack-surface p-6 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="unsaved-outfit-modal-title" className="text-lg font-semibold text-rack-text">
              Discard unsaved changes?
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-rack-muted">
              You have unsaved edits to this outfit. Leaving now will discard your changes.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowUnsavedModal(false)}
                className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg border border-rack-border bg-rack-surface px-4 text-xs font-medium text-rack-text transition-colors hover:bg-rack-bg"
              >
                Keep editing
              </button>
              <button
                type="button"
                onClick={() => {
                  allowLeaveRef.current = true;
                  setShowUnsavedModal(false);
                  router.push('/outfits');
                }}
                className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg bg-red-700 px-4 text-xs font-medium text-white transition-colors hover:bg-red-800"
              >
                Leave without saving
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
