'use client';

import { Instrument_Serif, Manrope } from 'next/font/google';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { getCategoryStyle } from '@/lib/constants/category-colors';
import { useStableSignedUrlMap } from '@/lib/storage/client-signed-url-cache';
import { createClient } from '@/lib/supabase/client';
import type { CollectionItem, WardrobeCollection, WardrobeItem } from '@/types/clothing';
import './wardrobe.css';
import { CollectionCard } from './collection-card';
import {
  AddItemsToCollectionModal,
  CollectionFormModal,
  DeleteCollectionModal,
} from './collection-modals';
import { WardrobeFiltersPanel } from './wardrobe-filters-panel';
import { WardrobeItemCard } from './wardrobe-item-card';
import { WardrobeItemDrawer } from './wardrobe-item-drawer';
import {
  EMPTY_ADVANCED_FILTERS,
  countActiveAdvancedFilters,
  filterAndSortWardrobeItems,
  formatOptionLabel,
  getAvailableFilterOptions,
  getCategoryTabs,
  getColorMeta,
  type WardrobeAdvancedFilters,
  type WardrobeSortOption,
  type WardrobeViewMode,
} from './wardrobe-utils';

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

const VIEW_MODE_KEY = 'rack:wardrobe:view-mode';
const VIEW_MODE_EVENT = 'rack-wardrobe-view-mode';

function subscribeViewMode(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(VIEW_MODE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(VIEW_MODE_EVENT, callback);
  };
}

function getViewModeSnapshot(): WardrobeViewMode {
  const stored = window.localStorage.getItem(VIEW_MODE_KEY);
  if (stored === 'grid' || stored === 'compact' || stored === 'list') {
    return stored;
  }
  return 'grid';
}

const getViewModeServerSnapshot = (): WardrobeViewMode => 'grid';

type WardrobeTab = 'active' | 'collections' | 'archived';

interface WardrobeCatalogProps {
  userId: string;
  initialItems: WardrobeItem[];
  initialCollections: WardrobeCollection[];
  initialCollectionItems: CollectionItem[];
  collectionsSchemaReady: boolean;
  signedUrlMap: Record<string, string>;
}

export function WardrobeCatalog({
  userId,
  initialItems,
  initialCollections,
  initialCollectionItems,
  collectionsSchemaReady,
  signedUrlMap,
}: WardrobeCatalogProps) {
  const router = useRouter();

  const viewMode = useSyncExternalStore(
    subscribeViewMode,
    getViewModeSnapshot,
    getViewModeServerSnapshot
  );

  const [activeTab, setActiveTab] = useState<WardrobeTab>('active');
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [favoritesOnly, setFavoritesOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<WardrobeSortOption>('newest');
  const [appliedFilters, setAppliedFilters] = useState<WardrobeAdvancedFilters>(
    EMPTY_ADVANCED_FILTERS
  );
  const [isFiltersOpen, setIsFiltersOpen] = useState<boolean>(false);

  const [itemOverrides, setItemOverrides] = useState<Record<string, Partial<WardrobeItem>>>({});
  const {
    signedUrlMap: effectiveSignedUrlMap,
    updateCachedUrl,
    handleImageError,
  } = useStableSignedUrlMap(userId, signedUrlMap);
  const [deletedIds, setDeletedIds] = useState<string[]>([]);
  const [pendingFavoriteIds, setPendingFavoriteIds] = useState<Record<string, boolean>>({});
  const [pendingRemoveIds, setPendingRemoveIds] = useState<Record<string, boolean>>({});

  const [collections, setCollections] = useState<WardrobeCollection[]>(initialCollections);
  const [collectionItems, setCollectionItems] =
    useState<CollectionItem[]>(initialCollectionItems);

  const [isCreateCollectionOpen, setIsCreateCollectionOpen] = useState(false);
  const [renamingCollection, setRenamingCollection] = useState<WardrobeCollection | null>(null);
  const [deletingCollection, setDeletingCollection] = useState<WardrobeCollection | null>(null);
  const [isAddItemsPickerOpen, setIsAddItemsPickerOpen] = useState(false);
  const [detailMenuOpen, setDetailMenuOpen] = useState(false);

  const [actionNotice, setActionNotice] = useState<{
    type: 'success' | 'error' | 'warning';
    message: string;
  } | null>(null);

  const [drawerItemId, setDrawerItemId] = useState<string | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);

  const pendingFavoriteIdsRef = useRef<Set<string>>(new Set());
  const pendingRemoveKeysRef = useRef<Set<string>>(new Set());
  const drawerCloseTimerRef = useRef<number | null>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const detailMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (drawerCloseTimerRef.current !== null) {
        window.clearTimeout(drawerCloseTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!detailMenuOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (detailMenuRef.current && !detailMenuRef.current.contains(event.target as Node)) {
        setDetailMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDetailMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [detailMenuOpen]);

  const allItems = useMemo(() => {
    const deletedSet = new Set(deletedIds);
    return initialItems
      .filter((item) => !deletedSet.has(item.id))
      .map((item) =>
        item.id in itemOverrides ? { ...item, ...itemOverrides[item.id] } : item
      );
  }, [initialItems, deletedIds, itemOverrides]);

  const activeItems = useMemo(
    () => allItems.filter((item) => !item.is_archived),
    [allItems]
  );

  const archivedItems = useMemo(
    () => allItems.filter((item) => Boolean(item.is_archived)),
    [allItems]
  );

  const activeItemsMap = useMemo(() => {
    const map = new Map<string, WardrobeItem>();
    for (const item of activeItems) {
      map.set(item.id, item);
    }
    return map;
  }, [activeItems]);

  const selectedCollection = useMemo(
    () =>
      selectedCollectionId
        ? collections.find((col) => col.id === selectedCollectionId) ?? null
        : null,
    [collections, selectedCollectionId]
  );

  // Active items per collection (automatically excludes archived items without deleting memberships)
  const activeItemsByCollection = useMemo(() => {
    const map = new Map<string, WardrobeItem[]>();
    for (const col of collections) {
      map.set(col.id, []);
    }
    for (const membership of collectionItems) {
      const activeItem = activeItemsMap.get(membership.item_id);
      if (activeItem) {
        const list = map.get(membership.collection_id);
        if (list) {
          list.push(activeItem);
        }
      }
    }
    return map;
  }, [collections, collectionItems, activeItemsMap]);

  // All membership IDs (including archived) for accurate badge display & preselection
  const itemCollectionIdsMap = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const membership of collectionItems) {
      const list = map.get(membership.item_id) ?? [];
      list.push(membership.collection_id);
      map.set(membership.item_id, list);
    }
    return map;
  }, [collectionItems]);

  // Existing member item IDs in the currently viewed collection (active + archived to prevent duplicate PK)
  const selectedCollectionAllMemberIds = useMemo(() => {
    if (!selectedCollectionId) return new Set<string>();
    const ids = new Set<string>();
    for (const membership of collectionItems) {
      if (membership.collection_id === selectedCollectionId) {
        ids.add(membership.item_id);
      }
    }
    return ids;
  }, [collectionItems, selectedCollectionId]);

  const isCollectionDetailView = activeTab === 'collections' && selectedCollection !== null;

  const baseListItems = useMemo(() => {
    if (isCollectionDetailView && selectedCollection) {
      return activeItemsByCollection.get(selectedCollection.id) ?? [];
    }
    if (activeTab === 'archived') {
      return archivedItems;
    }
    return activeItems;
  }, [
    isCollectionDetailView,
    selectedCollection,
    activeItemsByCollection,
    activeTab,
    archivedItems,
    activeItems,
  ]);

  const categoryTabs = useMemo(() => getCategoryTabs(baseListItems), [baseListItems]);
  const filterOptions = useMemo(() => getAvailableFilterOptions(baseListItems), [baseListItems]);

  const filteredItems = useMemo(
    () =>
      filterAndSortWardrobeItems(baseListItems, {
        category: selectedCategory,
        favoritesOnly,
        searchQuery,
        advanced: appliedFilters,
        sortBy,
      }),
    [baseListItems, selectedCategory, favoritesOnly, searchQuery, appliedFilters, sortBy]
  );

  const drawerItem = useMemo(
    () => (drawerItemId ? allItems.find((item) => item.id === drawerItemId) ?? null : null),
    [allItems, drawerItemId]
  );

  const activeAdvancedCount = countActiveAdvancedFilters(appliedFilters);
  const hasAnyActiveFilter =
    selectedCategory !== 'all' ||
    favoritesOnly ||
    searchQuery.trim().length > 0 ||
    activeAdvancedCount > 0;

  const handleChangeViewMode = (mode: WardrobeViewMode) => {
    window.localStorage.setItem(VIEW_MODE_KEY, mode);
    window.dispatchEvent(new Event(VIEW_MODE_EVENT));
  };

  const handleClearAllFilters = useCallback(() => {
    setSelectedCategory('all');
    setFavoritesOnly(false);
    setSearchQuery('');
    setAppliedFilters(EMPTY_ADVANCED_FILTERS);
  }, []);

  const handleSwitchTab = (tab: WardrobeTab) => {
    setActiveTab(tab);
    setIsFiltersOpen(false);
    setDetailMenuOpen(false);
    if (tab !== 'collections') {
      setSelectedCollectionId(null);
    }
  };

  const handleOpenCollection = (collectionId: string) => {
    setSelectedCollectionId(collectionId);
    setIsFiltersOpen(false);
    setDetailMenuOpen(false);
    handleClearAllFilters();
  };

  const handleOpenDrawer = useCallback((item: WardrobeItem, triggerEl: HTMLElement | null) => {
    if (drawerCloseTimerRef.current !== null) {
      window.clearTimeout(drawerCloseTimerRef.current);
      drawerCloseTimerRef.current = null;
    }
    lastTriggerRef.current = triggerEl;
    setDrawerItemId(item.id);
    setIsDrawerOpen(true);
  }, []);

  const handleCloseDrawer = useCallback(() => {
    setIsDrawerOpen(false);
    if (drawerCloseTimerRef.current !== null) {
      window.clearTimeout(drawerCloseTimerRef.current);
    }
    drawerCloseTimerRef.current = window.setTimeout(() => {
      setDrawerItemId(null);
      drawerCloseTimerRef.current = null;
      lastTriggerRef.current?.focus();
    }, 200);
  }, []);

  const handleToggleFavorite = useCallback(
    async (item: WardrobeItem) => {
      if (pendingFavoriteIdsRef.current.has(item.id)) return;

      const previousValue = item.is_favorite;
      const nextValue = !previousValue;

      pendingFavoriteIdsRef.current.add(item.id);
      setPendingFavoriteIds((prev) => ({ ...prev, [item.id]: true }));
      setActionNotice(null);

      setItemOverrides((prev) => ({
        ...prev,
        [item.id]: { ...prev[item.id], is_favorite: nextValue },
      }));

      try {
        const supabase = createClient();
        const { data, error } = await supabase
          .from('wardrobe_items')
          .update({
            is_favorite: nextValue,
            updated_at: new Date().toISOString(),
          })
          .eq('id', item.id)
          .eq('user_id', userId)
          .select('id, is_favorite')
          .single();

        if (error || !data) {
          throw new Error(error?.message || 'Unable to update favourite.');
        }

        setItemOverrides((prev) => ({
          ...prev,
          [item.id]: { ...prev[item.id], is_favorite: Boolean(data.is_favorite) },
        }));
        router.refresh();
      } catch {
        setItemOverrides((prev) => ({
          ...prev,
          [item.id]: { ...prev[item.id], is_favorite: previousValue },
        }));
        setActionNotice({
          type: 'error',
          message: `Could not update favourite for "${item.item_name}". Please try again.`,
        });
      } finally {
        pendingFavoriteIdsRef.current.delete(item.id);
        setPendingFavoriteIds((prev) => {
          const next = { ...prev };
          delete next[item.id];
          return next;
        });
      }
    },
    [router, userId]
  );

  const handleRenameItem = useCallback(
    async (item: WardrobeItem, nextName: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const supabase = createClient();
        const updatedAt = new Date().toISOString();
        const { data, error } = await supabase
          .from('wardrobe_items')
          .update({
            item_name: nextName,
            updated_at: updatedAt,
          })
          .eq('id', item.id)
          .eq('user_id', userId)
          .select('id, item_name, updated_at')
          .single();

        if (error || !data) {
          return {
            ok: false,
            error: error?.message || 'Unable to rename clothing item.',
          };
        }

        setItemOverrides((prev) => ({
          ...prev,
          [item.id]: {
            ...prev[item.id],
            item_name: data.item_name,
            updated_at: data.updated_at,
          },
        }));
        router.refresh();
        return { ok: true };
      } catch (err: unknown) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to rename clothing item.',
        };
      }
    },
    [router, userId]
  );

  const handleArchiveToggle = useCallback(
    async (
      item: WardrobeItem,
      nextArchived: boolean
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        const supabase = createClient();
        const updatedAt = new Date().toISOString();
        const { data, error } = await supabase
          .from('wardrobe_items')
          .update({
            is_archived: nextArchived,
            updated_at: updatedAt,
          })
          .eq('id', item.id)
          .eq('user_id', userId)
          .select('id, is_archived, updated_at')
          .single();

        if (error || !data) {
          if (error?.code === '42703' || error?.message?.includes('is_archived')) {
            return {
              ok: false,
              error:
                'Archive column is not yet added to your database. Please run the is_archived SQL migration in Supabase SQL Editor.',
            };
          }
          return {
            ok: false,
            error: error?.message || 'Unable to update archive state.',
          };
        }

        setItemOverrides((prev) => ({
          ...prev,
          [item.id]: {
            ...prev[item.id],
            is_archived: Boolean(data.is_archived),
            updated_at: data.updated_at,
          },
        }));

        handleCloseDrawer();
        setActionNotice({
          type: 'success',
          message: nextArchived
            ? `"${item.item_name}" moved to Archived.`
            : `"${item.item_name}" restored to your wardrobe.`,
        });
        router.refresh();
        return { ok: true };
      } catch (err: unknown) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to update archive state.',
        };
      }
    },
    [handleCloseDrawer, router, userId]
  );

  const handleDeleteItem = useCallback(
    async (item: WardrobeItem): Promise<{ ok: boolean; error?: string }> => {
      try {
        const response = await fetch(`/api/wardrobe/items/${encodeURIComponent(item.id)}`, {
          method: 'DELETE',
        });

        const payload = (await response.json().catch(() => null)) as {
          success?: boolean;
          error?: string;
          warning?: string;
        } | null;

        if (!response.ok || !payload?.success) {
          return {
            ok: false,
            error: payload?.error || 'Failed to delete clothing item.',
          };
        }

        setDeletedIds((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]));
        setCollectionItems((prev) => prev.filter((m) => m.item_id !== item.id));
        handleCloseDrawer();
        setActionNotice({
          type: payload.warning ? 'warning' : 'success',
          message: payload.warning
            ? payload.warning
            : `"${item.item_name}" was permanently deleted.`,
        });
        router.refresh();
        return { ok: true };
      } catch (err: unknown) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to delete clothing item.',
        };
      }
    },
    [handleCloseDrawer, router]
  );

  const handleCreateCollection = useCallback(
    async (
      trimmedName: string
    ): Promise<{ ok: boolean; collection?: WardrobeCollection; error?: string }> => {
      try {
        const supabase = createClient();
        const now = new Date().toISOString();
        const { data, error } = await supabase
          .from('collections')
          .insert({
            user_id: userId,
            name: trimmedName,
            created_at: now,
            updated_at: now,
          })
          .select('*')
          .single();

        if (error || !data) {
          if (error?.code === '23505') {
            return { ok: false, error: 'You already have a collection with that name.' };
          }
          if (error?.code === '42P01' || error?.code === 'PGRST205') {
            return {
              ok: false,
              error: 'Collections tables are not yet created in Supabase.',
            };
          }
          return { ok: false, error: error?.message || 'Could not create collection.' };
        }

        const created = data as WardrobeCollection;
        setCollections((prev) => [created, ...prev]);
        setActionNotice({
          type: 'success',
          message: `Created collection "${created.name}".`,
        });
        router.refresh();
        return { ok: true, collection: created };
      } catch (err: unknown) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Could not create collection.',
        };
      }
    },
    [router, userId]
  );

  const handleRenameCollection = useCallback(
    async (
      collection: WardrobeCollection,
      trimmedName: string
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        const supabase = createClient();
        const updatedAt = new Date().toISOString();
        const { data, error } = await supabase
          .from('collections')
          .update({
            name: trimmedName,
            updated_at: updatedAt,
          })
          .eq('id', collection.id)
          .eq('user_id', userId)
          .select('*')
          .single();

        if (error || !data) {
          if (error?.code === '23505') {
            return { ok: false, error: 'You already have a collection with that name.' };
          }
          return { ok: false, error: error?.message || 'Could not rename collection.' };
        }

        const updated = data as WardrobeCollection;
        setCollections((prev) =>
          prev.map((c) => (c.id === updated.id ? updated : c))
        );
        setActionNotice({
          type: 'success',
          message: `Renamed collection to "${updated.name}".`,
        });
        router.refresh();
        return { ok: true };
      } catch (err: unknown) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Could not rename collection.',
        };
      }
    },
    [router, userId]
  );

  const handleDeleteCollection = useCallback(
    async (collection: WardrobeCollection): Promise<{ ok: boolean; error?: string }> => {
      try {
        const supabase = createClient();
        const { error } = await supabase
          .from('collections')
          .delete()
          .eq('id', collection.id)
          .eq('user_id', userId);

        if (error) {
          return { ok: false, error: error.message || 'Could not delete collection.' };
        }

        setCollections((prev) => prev.filter((c) => c.id !== collection.id));
        setCollectionItems((prev) => prev.filter((m) => m.collection_id !== collection.id));
        if (selectedCollectionId === collection.id) {
          setSelectedCollectionId(null);
        }
        setActionNotice({
          type: 'success',
          message: `Deleted collection "${collection.name}". Your wardrobe items were kept.`,
        });
        router.refresh();
        return { ok: true };
      } catch (err: unknown) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Could not delete collection.',
        };
      }
    },
    [router, selectedCollectionId, userId]
  );

  const handleAddItemsToCollection = useCallback(
    async (
      collection: WardrobeCollection,
      itemIds: string[]
    ): Promise<{ ok: boolean; error?: string }> => {
      const existingIds = new Set(
        collectionItems
          .filter((m) => m.collection_id === collection.id)
          .map((m) => m.item_id)
      );

      // Guard: only active items not already in the collection
      const validIdsToAdd = itemIds.filter(
        (id) => !existingIds.has(id) && activeItemsMap.has(id)
      );

      if (validIdsToAdd.length === 0) {
        return { ok: true };
      }

      try {
        const supabase = createClient();
        const now = new Date().toISOString();
        const rows = validIdsToAdd.map((itemId) => ({
          collection_id: collection.id,
          item_id: itemId,
          added_at: now,
        }));

        const { data, error } = await supabase
          .from('collection_items')
          .upsert(rows, { onConflict: 'collection_id,item_id', ignoreDuplicates: true })
          .select('collection_id, item_id, added_at');

        if (error) {
          return { ok: false, error: error.message || 'Could not add items to collection.' };
        }

        const inserted = ((data ?? rows) as CollectionItem[]);
        setCollectionItems((prev) => {
          const existingKeys = new Set(
            prev.map((m) => `${m.collection_id}:${m.item_id}`)
          );
          const fresh = inserted.filter(
            (m) => !existingKeys.has(`${m.collection_id}:${m.item_id}`)
          );
          return [...fresh, ...prev];
        });

        setActionNotice({
          type: 'success',
          message: `Added ${validIdsToAdd.length} ${
            validIdsToAdd.length === 1 ? 'item' : 'items'
          } to "${collection.name}".`,
        });
        router.refresh();
        return { ok: true };
      } catch (err: unknown) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Could not add items to collection.',
        };
      }
    },
    [activeItemsMap, collectionItems, router]
  );

  const handleRemoveItemFromCollection = useCallback(
    async (collectionId: string, item: WardrobeItem) => {
      const opKey = `${collectionId}:${item.id}`;
      if (pendingRemoveKeysRef.current.has(opKey)) return;

      pendingRemoveKeysRef.current.add(opKey);
      setPendingRemoveIds((prev) => ({ ...prev, [item.id]: true }));
      setActionNotice(null);

      try {
        const supabase = createClient();
        const { error } = await supabase
          .from('collection_items')
          .delete()
          .eq('collection_id', collectionId)
          .eq('item_id', item.id);

        if (error) {
          throw new Error(error.message);
        }

        setCollectionItems((prev) =>
          prev.filter((m) => !(m.collection_id === collectionId && m.item_id === item.id))
        );
        setActionNotice({
          type: 'success',
          message: `Removed "${item.item_name}" from collection.`,
        });
        router.refresh();
      } catch {
        setActionNotice({
          type: 'error',
          message: `Could not remove "${item.item_name}" from collection.`,
        });
      } finally {
        pendingRemoveKeysRef.current.delete(opKey);
        setPendingRemoveIds((prev) => {
          const next = { ...prev };
          delete next[item.id];
          return next;
        });
      }
    },
    [router]
  );

  const handleSaveItemCollectionMemberships = useCallback(
    async (
      item: WardrobeItem,
      nextCollectionIds: string[]
    ): Promise<{ ok: boolean; error?: string }> => {
      if (item.is_archived) {
        return {
          ok: false,
          error: 'Archived items cannot be added to new collections.',
        };
      }

      const currentIds = itemCollectionIdsMap.get(item.id) ?? [];
      const nextSet = new Set(nextCollectionIds);
      const currentSet = new Set(currentIds);

      const toAdd = nextCollectionIds.filter((colId) => !currentSet.has(colId));
      const toRemove = currentIds.filter((colId) => !nextSet.has(colId));

      if (toAdd.length === 0 && toRemove.length === 0) {
        return { ok: true };
      }

      try {
        const supabase = createClient();
        const now = new Date().toISOString();

        if (toAdd.length > 0) {
          const rows = toAdd.map((collectionId) => ({
            collection_id: collectionId,
            item_id: item.id,
            added_at: now,
          }));
          const { error: insertError } = await supabase
            .from('collection_items')
            .upsert(rows, { onConflict: 'collection_id,item_id', ignoreDuplicates: true });

          if (insertError) {
            return { ok: false, error: insertError.message };
          }
        }

        if (toRemove.length > 0) {
          const { error: deleteError } = await supabase
            .from('collection_items')
            .delete()
            .eq('item_id', item.id)
            .in('collection_id', toRemove);

          if (deleteError) {
            return { ok: false, error: deleteError.message };
          }
        }

        setCollectionItems((prev) => {
          const withoutRemoved = prev.filter(
            (m) => !(m.item_id === item.id && toRemove.includes(m.collection_id))
          );
          const existingKeys = new Set(
            withoutRemoved.map((m) => `${m.collection_id}:${m.item_id}`)
          );
          const addedRows: CollectionItem[] = toAdd
            .filter((colId) => !existingKeys.has(`${colId}:${item.id}`))
            .map((colId) => ({
              collection_id: colId,
              item_id: item.id,
              added_at: now,
            }));
          return [...addedRows, ...withoutRemoved];
        });

        router.refresh();
        return { ok: true };
      } catch (err: unknown) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to update collections.',
        };
      }
    },
    [itemCollectionIdsMap, router]
  );

  const handleReplaceItemImage = useCallback(
    async (
      item: WardrobeItem,
      processedFile: File
    ): Promise<{ ok: boolean; error?: string; cleanupWarning?: string }> => {
      try {
        const supabase = createClient();
        const newStoragePath = `${userId}/${crypto.randomUUID()}.png`;

        // 1. Upload processed transparent PNG to a new unique ownership-verified path
        const { error: uploadError } = await supabase.storage
          .from('wardrobe-images')
          .upload(newStoragePath, processedFile, {
            contentType: 'image/png',
            cacheControl: '3600',
            upsert: false,
          });

        if (uploadError) {
          return { ok: false, error: `Storage upload failed: ${uploadError.message}` };
        }

        // 2. Atomically swap DB image reference and clean up old unreferenced image server-side
        let response: Response;
        try {
          response = await fetch(`/api/wardrobe/items/${encodeURIComponent(item.id)}/image`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ newStoragePath }),
          });
        } catch (fetchErr) {
          await supabase.storage.from('wardrobe-images').remove([newStoragePath]).catch(() => undefined);
          throw fetchErr;
        }

        const payload = (await response.json().catch(() => null)) as {
          success?: boolean;
          error?: string;
          image_url?: string;
          signedUrl?: string;
          updated_at?: string;
          cleanupWarning?: string;
        } | null;

        if (!response.ok || !payload?.success || !payload.image_url) {
          await supabase.storage.from('wardrobe-images').remove([newStoragePath]).catch(() => undefined);
          return {
            ok: false,
            error: payload?.error || 'Could not update clothing image in wardrobe.',
          };
        }

        if (payload.signedUrl) {
          if (item.image_url && item.image_url !== payload.image_url) {
            updateCachedUrl(item.image_url, '');
          }
          updateCachedUrl(payload.image_url, payload.signedUrl);
        }

        setItemOverrides((prev) => ({
          ...prev,
          [item.id]: {
            ...prev[item.id],
            image_url: payload.image_url,
            ...(payload.updated_at ? { updated_at: payload.updated_at } : {}),
          },
        }));

        router.refresh();
        return {
          ok: true,
          ...(payload.cleanupWarning ? { cleanupWarning: payload.cleanupWarning } : {}),
        };
      } catch (err: unknown) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to replace clothing image.',
        };
      }
    },
    [router, updateCachedUrl, userId]
  );

  const removeAppliedFilterChip = (
    group: keyof WardrobeAdvancedFilters,
    value: string
  ) => {
    setAppliedFilters((prev) => ({
      ...prev,
      [group]: prev[group].filter((v) => v !== value),
    }));
  };

  const countLabel = hasAnyActiveFilter
    ? `${filteredItems.length} of ${baseListItems.length} ${
        baseListItems.length === 1 ? 'item' : 'items'
      }`
    : `${baseListItems.length} ${baseListItems.length === 1 ? 'item' : 'items'}`;

  const renderFiltersAndItemsGrid = () => (
    <>
      {/* Category Quick Filters */}
      <nav aria-label="Category filters" className="flex flex-wrap items-center gap-2">
        {categoryTabs.map((tab) => {
          const active = selectedCategory === tab.key;
          const isAll = tab.key === 'all';
          const style = !isAll ? getCategoryStyle(tab.key) : null;

          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSelectedCategory(tab.key)}
              aria-pressed={active}
              style={
                !active && style
                  ? {
                      backgroundColor: style.bgHex,
                      color: style.textHex,
                    }
                  : undefined
              }
              className={[
                'cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all',
                active
                  ? 'border-rack-accent bg-rack-accent text-white'
                  : isAll
                  ? 'border-rack-border bg-rack-surface text-rack-muted hover:border-rack-accent/40 hover:text-rack-text'
                  : 'border-black/5 hover:brightness-95',
              ].join(' ')}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Search & Compact Toolbar */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
              <svg
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-rack-muted"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.75}
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="m21 21-4.35-4.35m0 0A7.5 7.5 0 1 0 6.04 6.04a7.5 7.5 0 0 0 10.61 10.61Z"
                />
              </svg>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search your wardrobe..."
                aria-label="Search your wardrobe"
                className="h-9 w-full rounded-lg border border-rack-border bg-rack-surface pr-8 pl-9 text-xs text-rack-text placeholder:text-rack-muted/75 focus:border-rack-accent focus:outline-hidden"
              />
              {searchQuery.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  title="Clear search"
                  className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-rack-muted hover:text-rack-text"
                >
                  <svg
                    className="h-3.5 w-3.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setFavoritesOnly((prev) => !prev)}
              aria-pressed={favoritesOnly}
              className={[
                'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors',
                favoritesOnly
                  ? 'border-rack-accent bg-rack-accent/10 text-rack-accent'
                  : 'border-rack-border bg-rack-surface text-rack-muted hover:border-rack-accent/40 hover:text-rack-text',
              ].join(' ')}
            >
              <svg
                className="h-3.5 w-3.5"
                viewBox="0 0 24 24"
                fill={favoritesOnly ? 'currentColor' : 'none'}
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
              <span>Favourites</span>
            </button>

            <button
              type="button"
              data-filters-trigger="true"
              onClick={() => setIsFiltersOpen((prev) => !prev)}
              aria-expanded={isFiltersOpen}
              className={[
                'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors',
                isFiltersOpen || activeAdvancedCount > 0
                  ? 'border-rack-accent bg-rack-accent/10 text-rack-accent'
                  : 'border-rack-border bg-rack-surface text-rack-muted hover:border-rack-accent/40 hover:text-rack-text',
              ].join(' ')}
            >
              <svg
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.75}
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M10.5 6h9.75M10.5 6a1.5 1.5 0 1 1-3 0m3 0a1.5 1.5 0 1 0-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 0 1-3 0m3 0a1.5 1.5 0 0 0-3 0m-9.75 0h9.75"
                />
              </svg>
              <span>Filters</span>
              {activeAdvancedCount > 0 && (
                <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rack-accent px-1 text-[10px] font-semibold text-white">
                  {activeAdvancedCount}
                </span>
              )}
            </button>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as WardrobeSortOption)}
                aria-label="Sort wardrobe items"
                className="h-9 cursor-pointer appearance-none rounded-lg border border-rack-border bg-rack-surface pr-8 pl-3 text-xs font-medium text-rack-text focus:border-rack-accent focus:outline-hidden"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="name-asc">Name A–Z</option>
                <option value="name-desc">Name Z–A</option>
                <option value="category">Category</option>
                <option value="favorites">Favourites first</option>
              </select>
              <svg
                className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-rack-muted"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.75}
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
              </svg>
            </div>

            <div
              role="group"
              aria-label="View mode"
              className="inline-flex h-9 items-center rounded-lg border border-rack-border bg-rack-surface p-0.5"
            >
              <button
                type="button"
                onClick={() => handleChangeViewMode('grid')}
                aria-label="Grid view"
                aria-pressed={viewMode === 'grid'}
                title="Grid view"
                className={[
                  'inline-flex h-7.5 w-8 cursor-pointer items-center justify-center rounded-md transition-colors',
                  viewMode === 'grid'
                    ? 'bg-rack-accent text-white'
                    : 'text-rack-muted hover:text-rack-text',
                ].join(' ')}
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 5.25h6.75v6.75H3.75V5.25Zm9.75 0h6.75v6.75H13.5V5.25Zm-9.75 9.75h6.75v6.75H3.75V15Zm9.75 0h6.75v6.75H13.5V15Z" />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => handleChangeViewMode('compact')}
                aria-label="Compact view"
                aria-pressed={viewMode === 'compact'}
                title="Compact view"
                className={[
                  'inline-flex h-7.5 w-8 cursor-pointer items-center justify-center rounded-md transition-colors',
                  viewMode === 'compact'
                    ? 'bg-rack-accent text-white'
                    : 'text-rack-muted hover:text-rack-text',
                ].join(' ')}
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 5h4v4H4V5Zm6 0h4v4h-4V5Zm6 0h4v4h-4V5ZM4 11h4v4H4v-4Zm6 0h4v4h-4v-4Zm6 0h4v4h-4v-4ZM4 17h4v2H4v-2Zm6 0h4v2h-4v-2Zm6 0h4v2h-4v-2Z" />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => handleChangeViewMode('list')}
                aria-label="List view"
                aria-pressed={viewMode === 'list'}
                title="List view"
                className={[
                  'inline-flex h-7.5 w-8 cursor-pointer items-center justify-center rounded-md transition-colors',
                  viewMode === 'list'
                    ? 'bg-rack-accent text-white'
                    : 'text-rack-muted hover:text-rack-text',
                ].join(' ')}
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 6.75h12M8.25 12h12m-12 5.25h12M3.75 6.75h.007v.008H3.75V6.75Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0ZM3.75 12h.007v.008H3.75V12Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Zm-.375 5.25h.007v.008H3.75v-.008Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        {isFiltersOpen && (
          <WardrobeFiltersPanel
            initialFilters={appliedFilters}
            options={filterOptions}
            onApply={(next) => {
              setAppliedFilters(next);
              setIsFiltersOpen(false);
            }}
            onClearAll={() => {
              setAppliedFilters(EMPTY_ADVANCED_FILTERS);
            }}
            onClose={() => setIsFiltersOpen(false)}
          />
        )}

        {activeAdvancedCount > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {appliedFilters.colors.map((color) => {
              const meta = getColorMeta(color);
              return (
                <button
                  key={`chip-color-${color}`}
                  type="button"
                  onClick={() => removeAppliedFilterChip('colors', color)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rack-border bg-rack-surface px-2.5 py-1 text-xs text-rack-text transition-colors hover:border-rack-accent/50"
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${
                      meta.isLight ? 'ring-1 ring-inset ring-rack-border' : ''
                    }`}
                    style={{ backgroundColor: meta.hex }}
                    aria-hidden="true"
                  />
                  <span>{meta.label}</span>
                  <span aria-hidden="true" className="text-rack-muted">
                    ×
                  </span>
                </button>
              );
            })}

            {appliedFilters.styles.map((style) => (
              <button
                key={`chip-style-${style}`}
                type="button"
                onClick={() => removeAppliedFilterChip('styles', style)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rack-border bg-rack-surface px-2.5 py-1 text-xs text-rack-text transition-colors hover:border-rack-accent/50"
              >
                <span>{formatOptionLabel(style)}</span>
                <span aria-hidden="true" className="text-rack-muted">
                  ×
                </span>
              </button>
            ))}

            {appliedFilters.patterns.map((pattern) => (
              <button
                key={`chip-pattern-${pattern}`}
                type="button"
                onClick={() => removeAppliedFilterChip('patterns', pattern)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rack-border bg-rack-surface px-2.5 py-1 text-xs text-rack-text transition-colors hover:border-rack-accent/50"
              >
                <span>{formatOptionLabel(pattern)}</span>
                <span aria-hidden="true" className="text-rack-muted">
                  ×
                </span>
              </button>
            ))}

            {appliedFilters.seasons.map((season) => (
              <button
                key={`chip-season-${season}`}
                type="button"
                onClick={() => removeAppliedFilterChip('seasons', season)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rack-border bg-rack-surface px-2.5 py-1 text-xs text-rack-text transition-colors hover:border-rack-accent/50"
              >
                <span>{formatOptionLabel(season)}</span>
                <span aria-hidden="true" className="text-rack-muted">
                  ×
                </span>
              </button>
            ))}

            <button
              type="button"
              onClick={() => setAppliedFilters(EMPTY_ADVANCED_FILTERS)}
              className="cursor-pointer px-1 text-xs font-medium text-rack-accent hover:underline"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>

      {/* Results Count Bar */}
      <div className="flex items-center justify-between text-xs text-rack-muted">
        <p className="tabular-nums">{countLabel}</p>
        {hasAnyActiveFilter && (
          <button
            type="button"
            onClick={handleClearAllFilters}
            className="cursor-pointer font-medium text-rack-accent transition-colors hover:underline"
          >
            Reset all
          </button>
        )}
      </div>

      {/* No Matching Results / Items Grid */}
      {filteredItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-rack-border bg-rack-surface px-6 py-14 text-center">
          <p className={`${instrumentSerif.className} text-2xl font-normal text-rack-text`}>
            No matching items
          </p>
          <p className="mt-1.5 max-w-sm text-xs text-rack-muted">
            No pieces match the current search or filters.
          </p>
          <button
            type="button"
            onClick={handleClearAllFilters}
            className="mt-5 cursor-pointer rounded-lg border border-rack-border bg-rack-bg px-4 py-2 text-xs font-medium text-rack-text transition-colors hover:border-rack-accent/40"
          >
            Clear search and filters
          </button>
        </div>
      ) : viewMode === 'list' ? (
        <div className="divide-y divide-rack-border overflow-hidden rounded-xl border border-rack-border bg-rack-surface">
          {filteredItems.map((item, index) => (
            <WardrobeItemCard
              key={item.id}
              item={item}
              imageUrl={effectiveSignedUrlMap[item.image_url] ?? ''}
              viewMode="list"
              eager={index < 8}
              isFavoritePending={Boolean(pendingFavoriteIds[item.id])}
              isRemovePending={Boolean(pendingRemoveIds[item.id])}
              onToggleFavorite={handleToggleFavorite}
              onSelectItem={handleOpenDrawer}
              onImageError={handleImageError}
              onRemoveFromCollection={
                isCollectionDetailView && selectedCollection
                  ? (target) => handleRemoveItemFromCollection(selectedCollection.id, target)
                  : undefined
              }
            />
          ))}
        </div>
      ) : viewMode === 'compact' ? (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 xl:grid-cols-8">
          {filteredItems.map((item, index) => (
            <WardrobeItemCard
              key={item.id}
              item={item}
              imageUrl={effectiveSignedUrlMap[item.image_url] ?? ''}
              viewMode="compact"
              eager={index < 16}
              isFavoritePending={Boolean(pendingFavoriteIds[item.id])}
              isRemovePending={Boolean(pendingRemoveIds[item.id])}
              onToggleFavorite={handleToggleFavorite}
              onSelectItem={handleOpenDrawer}
              onImageError={handleImageError}
              onRemoveFromCollection={
                isCollectionDetailView && selectedCollection
                  ? (target) => handleRemoveItemFromCollection(selectedCollection.id, target)
                  : undefined
              }
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5 xl:gap-5">
          {filteredItems.map((item, index) => (
            <WardrobeItemCard
              key={item.id}
              item={item}
              imageUrl={effectiveSignedUrlMap[item.image_url] ?? ''}
              viewMode="grid"
              eager={index < 10}
              isFavoritePending={Boolean(pendingFavoriteIds[item.id])}
              isRemovePending={Boolean(pendingRemoveIds[item.id])}
              onToggleFavorite={handleToggleFavorite}
              onSelectItem={handleOpenDrawer}
              onImageError={handleImageError}
              onRemoveFromCollection={
                isCollectionDetailView && selectedCollection
                  ? (target) => handleRemoveItemFromCollection(selectedCollection.id, target)
                  : undefined
              }
            />
          ))}
        </div>
      )}
    </>
  );

  return (
    <div className={`${manrope.className} w-full space-y-5`}>
      {/* ── Refined Single-Line Editorial Header ─────────────────── */}
      <header className="flex flex-col justify-between gap-4 border-b border-rack-border/80 pb-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h1
            className={`${instrumentSerif.className} wardrobe-serif-display text-[clamp(2.1rem,3.4vw,2.85rem)] font-normal leading-[1.06] tracking-[-0.02em] text-rack-text sm:whitespace-nowrap`}
          >
            Your wardrobe.
          </h1>
          <p className="mt-1 text-sm text-rack-muted">
            Everything you own, all in one place.
          </p>
        </div>

        <Link
          href="/wardrobe/add"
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
          <span>Add item</span>
        </Link>
      </header>

      {/* ── Action Feedback Banner ───────────────────────────────── */}
      {actionNotice && (
        <div
          role={actionNotice.type === 'error' ? 'alert' : 'status'}
          className={[
            'flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-xs',
            actionNotice.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-700'
              : actionNotice.type === 'warning'
              ? 'border-amber-200 bg-amber-50 text-amber-800'
              : 'border-emerald-200 bg-emerald-50/70 text-emerald-800',
          ].join(' ')}
        >
          <span>{actionNotice.message}</span>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="cursor-pointer font-semibold hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ── Internal Wardrobe Tabs (All items | Collections | Archived) ── */}
      <div className="flex items-center gap-6 border-b border-rack-border/80">
        <button
          type="button"
          onClick={() => handleSwitchTab('active')}
          aria-pressed={activeTab === 'active'}
          className={[
            '-mb-px cursor-pointer border-b-2 pb-2.5 text-sm transition-colors',
            activeTab === 'active'
              ? 'border-rack-accent font-medium text-rack-accent'
              : 'border-transparent text-rack-muted hover:text-rack-text',
          ].join(' ')}
        >
          All items{' '}
          <span className="ml-1 text-xs tabular-nums opacity-80">({activeItems.length})</span>
        </button>

        <button
          type="button"
          onClick={() => handleSwitchTab('collections')}
          aria-pressed={activeTab === 'collections'}
          className={[
            '-mb-px cursor-pointer border-b-2 pb-2.5 text-sm transition-colors',
            activeTab === 'collections'
              ? 'border-rack-accent font-medium text-rack-accent'
              : 'border-transparent text-rack-muted hover:text-rack-text',
          ].join(' ')}
        >
          Collections{' '}
          <span className="ml-1 text-xs tabular-nums opacity-80">({collections.length})</span>
        </button>

        <button
          type="button"
          onClick={() => handleSwitchTab('archived')}
          aria-pressed={activeTab === 'archived'}
          className={[
            '-mb-px cursor-pointer border-b-2 pb-2.5 text-sm transition-colors',
            activeTab === 'archived'
              ? 'border-rack-accent font-medium text-rack-accent'
              : 'border-transparent text-rack-muted hover:text-rack-text',
          ].join(' ')}
        >
          Archived{' '}
          <span className="ml-1 text-xs tabular-nums opacity-80">({archivedItems.length})</span>
        </button>
      </div>

      {/* ── Tab Content ───────────────────────────────────────────── */}
      {activeTab === 'collections' ? (
        !collectionsSchemaReady ? (
          <div className="rounded-xl border border-rack-border bg-[#F4F1EC] px-6 py-12 text-center">
            <h2
              className={`${instrumentSerif.className} text-2xl font-normal text-rack-text`}
            >
              Collections database setup needed
            </h2>
            <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-rack-muted">
              Run the Stage 3 collections SQL migration in your Supabase SQL Editor to enable custom
              wardrobe collections.
            </p>
          </div>
        ) : isCollectionDetailView && selectedCollection ? (
          /* ── Collection Detail View ─────────────────────────────── */
          <div className="space-y-5">
            <div>
              <button
                type="button"
                onClick={() => {
                  setSelectedCollectionId(null);
                  handleClearAllFilters();
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-rack-muted transition-colors hover:text-rack-accent"
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" />
                </svg>
                <span>Back to collections</span>
              </button>

              <div className="mt-3 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2
                    className={`${instrumentSerif.className} wardrobe-serif-display text-3xl font-normal leading-tight text-rack-text sm:text-[34px]`}
                  >
                    {selectedCollection.name}
                  </h2>
                  <p className="mt-0.5 text-xs tabular-nums text-rack-muted">
                    {baseListItems.length} {baseListItems.length === 1 ? 'item' : 'items'}
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsAddItemsPickerOpen(true)}
                    className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-rack-accent px-4 text-xs font-medium text-white transition-colors hover:bg-rack-accent-hover"
                  >
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
                    </svg>
                    <span>Add items</span>
                  </button>

                  <div ref={detailMenuRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setDetailMenuOpen((prev) => !prev)}
                      aria-label="Manage collection"
                      aria-expanded={detailMenuOpen}
                      className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-rack-border bg-rack-surface text-rack-muted transition-colors hover:text-rack-text"
                    >
                      <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 12.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5ZM12 18.75a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5Z" />
                      </svg>
                    </button>

                    {detailMenuOpen && (
                      <div
                        role="menu"
                        className="absolute right-0 top-11 z-20 w-44 rounded-lg border border-rack-border bg-rack-surface py-1 shadow-lg"
                      >
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setDetailMenuOpen(false);
                            setRenamingCollection(selectedCollection);
                          }}
                          className="flex w-full cursor-pointer items-center px-3 py-2 text-left text-xs text-rack-text hover:bg-rack-bg"
                        >
                          Rename collection
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setDetailMenuOpen(false);
                            setDeletingCollection(selectedCollection);
                          }}
                          className="flex w-full cursor-pointer items-center px-3 py-2 text-left text-xs text-red-600 hover:bg-red-50"
                        >
                          Delete collection
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {baseListItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-rack-border bg-[#F4F1EC] px-6 py-14 text-center">
                <h3
                  className={`${instrumentSerif.className} text-2xl font-normal text-rack-text`}
                >
                  This collection is empty
                </h3>
                <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-rack-muted">
                  Add active pieces from your wardrobe to start curating this collection.
                </p>
                <button
                  type="button"
                  onClick={() => setIsAddItemsPickerOpen(true)}
                  className="mt-5 inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-rack-accent px-4 text-xs font-medium text-white transition-colors hover:bg-rack-accent-hover"
                >
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
                  </svg>
                  <span>Add items</span>
                </button>
              </div>
            ) : (
              renderFiltersAndItemsGrid()
            )}
          </div>
        ) : (
          /* ── Collections Overview ───────────────────────────────── */
          <div className="space-y-5">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2
                  className={`${instrumentSerif.className} wardrobe-serif-display text-2xl font-normal text-rack-text sm:text-[30px]`}
                >
                  Your collections.
                </h2>
                <p className="mt-0.5 text-xs text-rack-muted">
                  A little organization, your way.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsCreateCollectionOpen(true)}
                className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-rack-accent px-4 text-xs font-medium text-white transition-colors hover:bg-rack-accent-hover"
              >
                <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
                </svg>
                <span>New collection</span>
              </button>
            </div>

            {collections.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-rack-border bg-[#F4F1EC] px-6 py-16 text-center">
                <h3
                  className={`${instrumentSerif.className} text-2xl font-normal text-rack-text`}
                >
                  No collections yet
                </h3>
                <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-rack-muted">
                  Create custom edits for work, travel, seasons, or favourite pairings without
                  moving items out of your main wardrobe.
                </p>
                <button
                  type="button"
                  onClick={() => setIsCreateCollectionOpen(true)}
                  className="mt-5 inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-rack-accent px-4 text-xs font-medium text-white transition-colors hover:bg-rack-accent-hover"
                >
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14M5 12h14" />
                  </svg>
                  <span>Create your first collection</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {collections.map((collection, index) => {
                  const members = activeItemsByCollection.get(collection.id) ?? [];
                  return (
                    <CollectionCard
                      key={collection.id}
                      collection={collection}
                      previewItems={members.slice(0, 4)}
                      activeItemCount={members.length}
                      signedUrlMap={effectiveSignedUrlMap}
                      eager={index < 4}
                      onOpen={handleOpenCollection}
                      onRename={setRenamingCollection}
                      onDelete={setDeletingCollection}
                      onImageError={handleImageError}
                    />
                  );
                })}
              </div>
            )}
          </div>
        )
      ) : allItems.length === 0 ? (
        /* ── Empty Wardrobe State ─────────────────────────────────── */
        <div className="flex flex-col items-center justify-center rounded-xl border border-rack-border bg-[#F4F1EC] px-6 py-16 text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-rack-border bg-rack-surface text-rack-muted">
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.5}
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 7a2 2 0 1 0-1.9-2.6M12 7v2.2M12 9.2 3.4 15.2c-.6.4-.3 1.3.4 1.3h16.4c.7 0 1-.9.4-1.3L12 9.2Z"
              />
            </svg>
          </div>
          <h2
            className={`${instrumentSerif.className} text-3xl font-normal tracking-[-0.015em] text-rack-text`}
          >
            Your wardrobe is empty
          </h2>
          <p className="mt-2 max-w-sm text-sm text-rack-muted">
            You haven&apos;t added any clothing items yet. Start building your digital catalogue by
            adding your first item.
          </p>
          <div className="mt-6">
            <Link
              href="/wardrobe/add"
              className="inline-flex h-11 items-center justify-center rounded-lg bg-rack-accent px-5 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover"
            >
              Add your first item
            </Link>
          </div>
        </div>
      ) : baseListItems.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-rack-border bg-[#F4F1EC] px-6 py-14 text-center">
          <h2
            className={`${instrumentSerif.className} text-2xl font-normal tracking-[-0.015em] text-rack-text`}
          >
            {activeTab === 'archived' ? 'No archived items' : 'All items are currently archived'}
          </h2>
          <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-rack-muted">
            {activeTab === 'archived'
              ? 'Items you archive are stored safely here without deleting their photos or details.'
              : 'You can restore any piece from your Archived tab or add a new clothing item.'}
          </p>
          <div className="mt-5">
            {activeTab === 'archived' ? (
              <button
                type="button"
                onClick={() => handleSwitchTab('active')}
                className="cursor-pointer rounded-lg border border-rack-border bg-rack-surface px-4 py-2 text-xs font-medium text-rack-text transition-colors hover:border-rack-accent/40"
              >
                View active items
              </button>
            ) : (
              <Link
                href="/wardrobe/add"
                className="inline-flex h-10 items-center justify-center rounded-lg bg-rack-accent px-4 text-xs font-medium text-white transition-colors hover:bg-rack-accent-hover"
              >
                Add item
              </Link>
            )}
          </div>
        </div>
      ) : (
        renderFiltersAndItemsGrid()
      )}

      {/* ── Slide-over Item Details Drawer ───────────────────────── */}
      <WardrobeItemDrawer
        key={drawerItem?.id ?? 'empty'}
        item={drawerItem}
        imageUrl={drawerItem ? effectiveSignedUrlMap[drawerItem.image_url] ?? '' : ''}
        open={isDrawerOpen && drawerItem !== null}
        isFavoritePending={drawerItem ? Boolean(pendingFavoriteIds[drawerItem.id]) : false}
        collections={collections}
        itemCollectionIds={drawerItem ? itemCollectionIdsMap.get(drawerItem.id) ?? [] : []}
        collectionsSchemaReady={collectionsSchemaReady}
        onClose={handleCloseDrawer}
        onToggleFavorite={handleToggleFavorite}
        onRenameItem={handleRenameItem}
        onArchiveToggle={handleArchiveToggle}
        onDeleteItem={handleDeleteItem}
        onSaveCollectionMemberships={handleSaveItemCollectionMemberships}
        onCreateCollection={handleCreateCollection}
        onReplaceItemImage={handleReplaceItemImage}
      />

      {/* ── Collection Create / Rename / Delete / Picker Modals ──── */}
      {isCreateCollectionOpen && (
        <CollectionFormModal
          mode="create"
          existingCollections={collections}
          serifClassName={instrumentSerif.className}
          onSubmit={async (trimmedName) => {
            const result = await handleCreateCollection(trimmedName);
            return { ok: result.ok, error: result.error };
          }}
          onClose={() => setIsCreateCollectionOpen(false)}
        />
      )}

      {renamingCollection && (
        <CollectionFormModal
          mode="rename"
          initialName={renamingCollection.name}
          existingCollections={collections}
          editingCollectionId={renamingCollection.id}
          serifClassName={instrumentSerif.className}
          onSubmit={(trimmedName) => handleRenameCollection(renamingCollection, trimmedName)}
          onClose={() => setRenamingCollection(null)}
        />
      )}

      {deletingCollection && (
        <DeleteCollectionModal
          collection={deletingCollection}
          onConfirm={() => handleDeleteCollection(deletingCollection)}
          onClose={() => setDeletingCollection(null)}
        />
      )}

      {isAddItemsPickerOpen && selectedCollection && (
        <AddItemsToCollectionModal
          collection={selectedCollection}
          activeItems={activeItems}
          existingMemberIds={selectedCollectionAllMemberIds}
          signedUrlMap={effectiveSignedUrlMap}
          serifClassName={instrumentSerif.className}
          onAddItems={(itemIds) => handleAddItemsToCollection(selectedCollection, itemIds)}
          onClose={() => setIsAddItemsPickerOpen(false)}
        />
      )}
    </div>
  );
}
