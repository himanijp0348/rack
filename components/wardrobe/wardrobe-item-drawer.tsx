'use client';

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import {
  BACKGROUND_REMOVAL_STAGE_LABELS,
  BackgroundRemovalCancelledError,
  removeImageBackground,
  type BackgroundRemovalStage,
} from '@/lib/background-removal';
import { getCategoryStyle } from '@/lib/constants/category-colors';
import type { WardrobeCollection, WardrobeItem } from '@/types/clothing';
import { MAX_COLLECTION_NAME_LENGTH } from './collection-modals';
import { formatOptionLabel, getColorMeta } from './wardrobe-utils';

const MAX_ITEM_NAME_LENGTH = 120;

interface WardrobeItemDrawerProps {
  item: WardrobeItem | null;
  imageUrl: string;
  open: boolean;
  isFavoritePending: boolean;
  collections: WardrobeCollection[];
  itemCollectionIds: string[];
  collectionsSchemaReady: boolean;
  onClose: () => void;
  onToggleFavorite: (item: WardrobeItem) => void;
  onRenameItem: (item: WardrobeItem, nextName: string) => Promise<{ ok: boolean; error?: string }>;
  onArchiveToggle: (
    item: WardrobeItem,
    nextArchived: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteItem: (item: WardrobeItem) => Promise<{ ok: boolean; error?: string }>;
  onSaveCollectionMemberships: (
    item: WardrobeItem,
    nextCollectionIds: string[]
  ) => Promise<{ ok: boolean; error?: string }>;
  onCreateCollection: (
    trimmedName: string
  ) => Promise<{ ok: boolean; collection?: WardrobeCollection; error?: string }>;
  onReplaceItemImage: (
    item: WardrobeItem,
    processedFile: File
  ) => Promise<{ ok: boolean; error?: string; cleanupWarning?: string }>;
}

function formatDateAdded(isoString: string): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return 'Unknown';
  return new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function WardrobeItemDrawer({
  item,
  imageUrl,
  open,
  isFavoritePending,
  collections,
  itemCollectionIds,
  collectionsSchemaReady,
  onClose,
  onToggleFavorite,
  onRenameItem,
  onArchiveToggle,
  onDeleteItem,
  onSaveCollectionMemberships,
  onCreateCollection,
  onReplaceItemImage,
}: WardrobeItemDrawerProps) {
  const [isRenaming, setIsRenaming] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [renameSaving, setRenameSaving] = useState(false);
  const [renameFeedback, setRenameFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [bgRemoveState, setBgRemoveState] = useState<'idle' | 'processing' | 'preview' | 'saving'>('idle');
  const [bgStage, setBgStage] = useState<BackgroundRemovalStage>('preparing');
  const [bgProcessedFile, setBgProcessedFile] = useState<File | null>(null);
  const [bgProcessedUrl, setBgProcessedUrl] = useState<string | null>(null);
  const [bgFeedback, setBgFeedback] = useState<{
    type: 'success' | 'error' | 'warning';
    message: string;
  } | null>(null);

  const bgAbortRef = useRef<AbortController | null>(null);
  const bgUrlRef = useRef<string | null>(null);

  const [isCollectionPickerOpen, setIsCollectionPickerOpen] = useState(false);
  const [draftCollectionIds, setDraftCollectionIds] = useState<string[]>(itemCollectionIds);
  const [collectionSaving, setCollectionSaving] = useState(false);
  const [isCreatingInlineCollection, setIsCreatingInlineCollection] = useState(false);
  const [inlineCollectionName, setInlineCollectionName] = useState('');
  const [inlineCreateSaving, setInlineCreateSaving] = useState(false);
  const [collectionFeedback, setCollectionFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [archiveSaving, setArchiveSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      closeButtonRef.current?.focus();
    }
  }, [open, item?.id]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;

      if (confirmDeleteOpen) {
        if (!isDeleting) {
          setConfirmDeleteOpen(false);
        }
        return;
      }

      if (isRenaming) {
        if (!renameSaving) {
          setIsRenaming(false);
          setRenameFeedback(null);
        }
        return;
      }

      if (isCollectionPickerOpen) {
        if (!collectionSaving && !inlineCreateSaving) {
          setIsCollectionPickerOpen(false);
          setIsCreatingInlineCollection(false);
          setInlineCollectionName('');
        }
        return;
      }

      if (!archiveSaving && !isDeleting) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    open,
    confirmDeleteOpen,
    isDeleting,
    isRenaming,
    renameSaving,
    isCollectionPickerOpen,
    collectionSaving,
    inlineCreateSaving,
    archiveSaving,
    onClose,
  ]);

  useEffect(() => {
    if (isRenaming) {
      renameInputRef.current?.focus();
      renameInputRef.current?.select();
    }
  }, [isRenaming]);

  useEffect(() => {
    return () => {
      bgAbortRef.current?.abort();
      if (bgUrlRef.current) {
        URL.revokeObjectURL(bgUrlRef.current);
        bgUrlRef.current = null;
      }
    };
  }, []);

  if (!item) return null;

  const categoryStyle = getCategoryStyle(item.category);
  const primaryColorMeta = getColorMeta(item.primary_color);
  const secondaryColors = (item.secondary_colors ?? []).filter((c) => c.trim().length > 0);
  const seasons = (item.season ?? []).filter((s) => s.trim().length > 0);
  const isArchived = Boolean(item.is_archived);
  const isBusy =
    renameSaving ||
    archiveSaving ||
    isDeleting ||
    collectionSaving ||
    inlineCreateSaving ||
    bgRemoveState === 'processing' ||
    bgRemoveState === 'saving';

  const memberCollections = collections.filter((col) => itemCollectionIds.includes(col.id));

  const startRename = () => {
    if (isBusy) return;
    setDraftName(item.item_name);
    setRenameFeedback(null);
    setActionError(null);
    setIsRenaming(true);
  };

  const cancelRename = () => {
    if (renameSaving) return;
    setIsRenaming(false);
    setRenameFeedback(null);
  };

  const submitRename = async (event?: FormEvent) => {
    event?.preventDefault();
    if (renameSaving) return;

    const trimmed = draftName.trim();
    if (!trimmed) {
      setRenameFeedback({ type: 'error', message: 'Item name cannot be empty.' });
      return;
    }

    if (trimmed.length > MAX_ITEM_NAME_LENGTH) {
      setRenameFeedback({
        type: 'error',
        message: `Item name must be ${MAX_ITEM_NAME_LENGTH} characters or fewer.`,
      });
      return;
    }

    if (trimmed === item.item_name) {
      setIsRenaming(false);
      setRenameFeedback(null);
      return;
    }

    setRenameSaving(true);
    setRenameFeedback(null);

    const result = await onRenameItem(item, trimmed);
    setRenameSaving(false);

    if (result.ok) {
      setIsRenaming(false);
      setRenameFeedback({ type: 'success', message: 'Name updated.' });
    } else {
      setRenameFeedback({
        type: 'error',
        message: result.error || 'Could not rename item. Please try again.',
      });
    }
  };

  const handleRenameKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      cancelRename();
    }
  };

  const openCollectionPicker = () => {
    if (isBusy || isArchived) return;
    setDraftCollectionIds(itemCollectionIds);
    setCollectionFeedback(null);
    setIsCreatingInlineCollection(false);
    setInlineCollectionName('');
    setIsCollectionPickerOpen(true);
  };

  const toggleDraftCollection = (collectionId: string) => {
    if (collectionSaving) return;
    setDraftCollectionIds((prev) =>
      prev.includes(collectionId)
        ? prev.filter((id) => id !== collectionId)
        : [...prev, collectionId]
    );
  };

  const handleCreateInlineCollection = async (event: FormEvent) => {
    event.preventDefault();
    if (inlineCreateSaving) return;

    const trimmed = inlineCollectionName.trim();
    if (!trimmed) {
      setCollectionFeedback({ type: 'error', message: 'Please enter a collection name.' });
      return;
    }
    if (trimmed.length > MAX_COLLECTION_NAME_LENGTH) {
      setCollectionFeedback({
        type: 'error',
        message: `Collection name must be ${MAX_COLLECTION_NAME_LENGTH} characters or fewer.`,
      });
      return;
    }
    const duplicate = collections.some(
      (col) => col.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setCollectionFeedback({
        type: 'error',
        message: 'You already have a collection with that name.',
      });
      return;
    }

    setInlineCreateSaving(true);
    setCollectionFeedback(null);
    const result = await onCreateCollection(trimmed);
    setInlineCreateSaving(false);

    if (result.ok && result.collection) {
      const createdId = result.collection.id;
      setDraftCollectionIds((prev) => (prev.includes(createdId) ? prev : [...prev, createdId]));
      setInlineCollectionName('');
      setIsCreatingInlineCollection(false);
    } else {
      setCollectionFeedback({
        type: 'error',
        message: result.error || 'Could not create collection.',
      });
    }
  };

  const handleSaveCollections = async () => {
    if (collectionSaving) return;
    setCollectionSaving(true);
    setCollectionFeedback(null);

    const result = await onSaveCollectionMemberships(item, draftCollectionIds);
    setCollectionSaving(false);

    if (result.ok) {
      setIsCollectionPickerOpen(false);
      setCollectionFeedback({ type: 'success', message: 'Collections updated.' });
    } else {
      setCollectionFeedback({
        type: 'error',
        message: result.error || 'Could not update collection memberships.',
      });
    }
  };

  const handleArchiveAction = async () => {
    if (isBusy) return;
    setArchiveSaving(true);
    setActionError(null);
    setConfirmDeleteOpen(false);

    const result = await onArchiveToggle(item, !isArchived);
    setArchiveSaving(false);

    if (!result.ok) {
      setActionError(result.error || 'Unable to update archive status.');
    }
  };

  const handleConfirmDelete = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    setActionError(null);

    const result = await onDeleteItem(item);
    setIsDeleting(false);

    if (!result.ok) {
      setConfirmDeleteOpen(false);
      setActionError(result.error || 'Unable to delete clothing item.');
    }
  };

  const clearBgPreview = () => {
    bgAbortRef.current?.abort();
    bgAbortRef.current = null;
    if (bgUrlRef.current) {
      URL.revokeObjectURL(bgUrlRef.current);
      bgUrlRef.current = null;
    }
    setBgProcessedFile(null);
    setBgProcessedUrl(null);
    setBgRemoveState('idle');
  };

  const handleStartBgRemoval = async () => {
    if (isBusy || !imageUrl) return;

    clearBgPreview();
    setBgFeedback(null);
    setActionError(null);

    const controller = new AbortController();
    bgAbortRef.current = controller;
    setBgRemoveState('processing');
    setBgStage('preparing');

    try {
      const response = await fetch(imageUrl, { signal: controller.signal });
      if (!response.ok) {
        throw new Error('Could not retrieve the clothing image for processing.');
      }
      const sourceBlob = await response.blob();
      const result = await removeImageBackground(sourceBlob, {
        signal: controller.signal,
        onStage: setBgStage,
      });

      if (controller.signal.aborted) return;

      const previewUrl = URL.createObjectURL(result.file);
      bgUrlRef.current = previewUrl;
      setBgProcessedFile(result.file);
      setBgProcessedUrl(previewUrl);
      setBgRemoveState('preview');
    } catch (err: unknown) {
      if (controller.signal.aborted || err instanceof BackgroundRemovalCancelledError) {
        setBgRemoveState('idle');
        return;
      }
      setBgRemoveState('idle');
      setBgFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Background removal could not be completed. The original image is preserved.',
      });
    } finally {
      if (bgAbortRef.current === controller) {
        bgAbortRef.current = null;
      }
    }
  };

  const handleConfirmReplaceImage = async () => {
    if (!bgProcessedFile || bgRemoveState === 'saving') return;
    setBgRemoveState('saving');
    setBgFeedback(null);

    const result = await onReplaceItemImage(item, bgProcessedFile);
    if (result.ok) {
      clearBgPreview();
      setBgFeedback(
        result.cleanupWarning
          ? { type: 'warning', message: result.cleanupWarning }
          : { type: 'success', message: 'Background removed and image updated.' }
      );
    } else {
      setBgRemoveState('preview');
      setBgFeedback({
        type: 'error',
        message: result.error || 'Could not replace the clothing image.',
      });
    }
  };

  return (
    <div
      className={[
        'fixed inset-0 z-50 flex justify-end transition-opacity duration-200',
        open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0',
      ].join(' ')}
      aria-hidden={!open}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/25 transition-opacity duration-200"
        onClick={() => {
          if (!isBusy) onClose();
        }}
      />

      {/* Drawer Panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-item-title"
        className={[
          'relative z-10 flex h-full w-full flex-col border-l border-rack-border bg-rack-surface shadow-2xl transition-transform duration-200 ease-out sm:w-[460px]',
          open ? 'wardrobe-drawer-enter translate-x-0' : 'translate-x-full',
        ].join(' ')}
      >
        {/* Top Bar */}
        <div className="flex shrink-0 items-center justify-between border-b border-rack-border/80 px-6 py-4">
          <span
            className="rounded-full px-2.5 py-0.5 text-[11.5px] font-medium"
            style={{
              backgroundColor: categoryStyle.bgHex,
              color: categoryStyle.textHex,
            }}
          >
            {categoryStyle.label}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleFavorite(item)}
              disabled={isFavoritePending}
              aria-pressed={item.is_favorite}
              aria-label={
                item.is_favorite
                  ? `Remove ${item.item_name} from favourites`
                  : `Add ${item.item_name} to favourites`
              }
              title={item.is_favorite ? 'Remove from favourites' : 'Add to favourites'}
              className={[
                'inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-rack-border bg-rack-bg transition-colors disabled:cursor-wait disabled:opacity-70',
                item.is_favorite
                  ? 'text-rack-accent hover:border-rack-accent/50'
                  : 'text-rack-muted hover:border-rack-accent/50 hover:text-rack-accent',
              ].join(' ')}
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill={item.is_favorite ? 'currentColor' : 'none'}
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

            <button
              ref={closeButtonRef}
              type="button"
              onClick={() => {
                if (!isBusy) onClose();
              }}
              aria-label="Close item details"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-rack-border bg-rack-bg text-rack-muted transition-colors hover:text-rack-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rack-accent"
            >
              <svg
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.75}
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Independently Scrollable Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Clothing Image & Background Removal Preview */}
          {bgRemoveState === 'preview' && bgProcessedUrl ? (
            <div className="space-y-3 rounded-xl border border-rack-border bg-rack-bg/70 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-rack-muted">
                Compare &amp; Confirm Replacement
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <div className="aspect-[4/5] w-full overflow-hidden rounded-lg border border-rack-border bg-rack-surface p-2">
                    {imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={imageUrl}
                        alt={`${item.item_name} original`}
                        className="h-full w-full object-contain"
                      />
                    )}
                  </div>
                  <p className="text-center text-[11px] text-rack-muted">Original</p>
                </div>

                <div className="space-y-1">
                  <div className="aspect-[4/5] w-full overflow-hidden rounded-lg border border-rack-accent/50 bg-rack-surface p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={bgProcessedUrl}
                      alt={`${item.item_name} background removed`}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <p className="text-center text-[11px] font-medium text-rack-accent">
                    Background removed
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-rack-border/80 pt-2.5">
                <button
                  type="button"
                  onClick={clearBgPreview}
                  className="cursor-pointer rounded-md border border-rack-border bg-rack-surface px-3 py-1.5 text-xs font-medium text-rack-muted hover:text-rack-text"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmReplaceImage}
                  className="cursor-pointer rounded-md bg-rack-accent px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rack-accent-hover"
                >
                  Use transparent image
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="relative flex aspect-[4/5] max-h-[300px] w-full items-center justify-center overflow-hidden rounded-xl border border-rack-border/80 bg-rack-bg">
                {imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={imageUrl}
                    alt={item.item_name}
                    className="h-full w-full object-contain p-4"
                  />
                ) : (
                  <span className="text-xs text-rack-muted">Image unavailable</span>
                )}

                {(bgRemoveState === 'processing' || bgRemoveState === 'saving') && (
                  <div className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 rounded-lg border border-rack-border bg-rack-surface/95 px-3 py-2 shadow-sm">
                    <div className="flex items-center gap-2 text-xs font-medium text-rack-text">
                      <svg className="h-3.5 w-3.5 animate-spin text-rack-accent" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      <span>
                        {bgRemoveState === 'saving'
                          ? 'Saving transparent image...'
                          : BACKGROUND_REMOVAL_STAGE_LABELS[bgStage]}
                      </span>
                    </div>
                    {bgRemoveState === 'processing' && (
                      <button
                        type="button"
                        onClick={clearBgPreview}
                        className="cursor-pointer text-xs font-medium text-rack-accent hover:underline"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                )}
              </div>

              {imageUrl && bgRemoveState === 'idle' && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleStartBgRemoval}
                    disabled={isBusy}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-rack-border bg-rack-bg px-2.5 py-1 text-xs font-medium text-rack-text transition-colors hover:border-rack-accent/40 hover:text-rack-accent disabled:opacity-55"
                  >
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456Z" />
                    </svg>
                    <span>Remove background</span>
                  </button>
                </div>
              )}

              {bgFeedback && (
                <p
                  role="status"
                  className={`text-xs font-medium ${
                    bgFeedback.type === 'success'
                      ? 'text-emerald-700'
                      : bgFeedback.type === 'warning'
                      ? 'text-amber-700'
                      : 'text-red-600'
                  }`}
                >
                  {bgFeedback.message}
                </p>
              )}
            </div>
          )}

          {/* Item Name & Inline Rename */}
          <div>
            {isRenaming ? (
              <form onSubmit={submitRename} className="space-y-2.5">
                <label htmlFor="rename-clothing-input" className="sr-only">
                  Item name
                </label>
                <input
                  id="rename-clothing-input"
                  ref={renameInputRef}
                  type="text"
                  maxLength={MAX_ITEM_NAME_LENGTH}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={handleRenameKeyDown}
                  disabled={renameSaving}
                  className="block w-full rounded-lg border border-rack-accent bg-rack-bg px-3 py-2 text-base font-medium text-rack-text focus:outline-hidden disabled:opacity-60"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-rack-muted">
                    {draftName.trim().length}/{MAX_ITEM_NAME_LENGTH}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={cancelRename}
                      disabled={renameSaving}
                      className="cursor-pointer rounded-lg border border-rack-border bg-rack-surface px-3 py-1.5 text-xs font-medium text-rack-muted hover:text-rack-text disabled:opacity-60"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={renameSaving}
                      className="cursor-pointer rounded-lg bg-rack-accent px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rack-accent-hover disabled:opacity-60"
                    >
                      {renameSaving ? 'Saving...' : 'Save'}
                    </button>
                  </div>
                </div>
              </form>
            ) : (
              <div className="flex items-start justify-between gap-2">
                <h2
                  id="drawer-item-title"
                  className="text-xl font-semibold leading-snug text-rack-text"
                >
                  {item.item_name}
                </h2>
                <button
                  type="button"
                  onClick={startRename}
                  aria-label="Rename clothing item"
                  title="Rename item"
                  className="mt-0.5 inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md border border-rack-border bg-rack-bg text-rack-muted transition-colors hover:border-rack-accent/40 hover:text-rack-accent"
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
                      d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L6.832 19.82a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.863 4.487Zm0 0L19.5 7.125"
                    />
                  </svg>
                </button>
              </div>
            )}

            <p className="mt-1 text-xs text-rack-muted">
              Added {formatDateAdded(item.created_at)}
              {isArchived ? ' · Archived' : ''}
            </p>

            {renameFeedback && (
              <p
                role="status"
                className={`mt-2 text-xs font-medium ${
                  renameFeedback.type === 'success' ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {renameFeedback.message}
              </p>
            )}
          </div>

          {/* Action Error Banner */}
          {actionError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
            >
              {actionError}
            </div>
          )}

          {/* Collections Membership & Picker */}
          <div className="space-y-2.5 rounded-xl border border-rack-border/80 bg-rack-bg/70 p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-[10.5px] font-semibold uppercase tracking-wider text-rack-muted">
                Collections
              </h3>
              {!isCollectionPickerOpen && (
                <button
                  type="button"
                  onClick={openCollectionPicker}
                  disabled={isBusy || isArchived || !collectionsSchemaReady}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-rack-border bg-rack-surface px-2.5 py-1 text-xs font-medium text-rack-text transition-colors hover:border-rack-accent/40 hover:text-rack-accent disabled:cursor-not-allowed disabled:opacity-55"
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
                      d="M12 10.5v6m3-3H9m4.06-7.19-2.12-2.12a1.5 1.5 0 0 0-1.061-.44H4.5A2.25 2.25 0 0 0 2.25 6v12a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9a2.25 2.25 0 0 0-2.25-2.25h-5.379a1.5 1.5 0 0 1-1.06-.44Z"
                    />
                  </svg>
                  <span>Add to collection</span>
                </button>
              )}
            </div>

            {!collectionsSchemaReady ? (
              <p className="text-[11px] text-rack-muted">
                Run the collections SQL migration in Supabase to organize items into collections.
              </p>
            ) : isArchived ? (
              <div className="space-y-1">
                {memberCollections.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {memberCollections.map((col) => (
                      <span
                        key={col.id}
                        className="rounded-full border border-rack-border bg-rack-surface px-2.5 py-0.5 text-xs font-medium text-rack-text"
                      >
                        {col.name}
                      </span>
                    ))}
                  </div>
                )}
                <p className="text-[11px] text-rack-muted">
                  Restore this item to add or change collection memberships.
                </p>
              </div>
            ) : isCollectionPickerOpen ? (
              <div className="space-y-3 pt-1">
                {collections.length === 0 ? (
                  <p className="text-xs text-rack-muted">
                    No collections yet. Create one below to organize this piece.
                  </p>
                ) : (
                  <ul className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                    {collections.map((col) => {
                      const checked = draftCollectionIds.includes(col.id);
                      return (
                        <li key={col.id}>
                          <label className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1 text-xs text-rack-text hover:bg-rack-surface">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleDraftCollection(col.id)}
                              disabled={collectionSaving}
                              className="h-3.5 w-3.5 accent-rack-accent"
                            />
                            <span className="truncate font-medium">{col.name}</span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {isCreatingInlineCollection ? (
                  <form onSubmit={handleCreateInlineCollection} className="space-y-2 border-t border-rack-border/80 pt-2.5">
                    <input
                      type="text"
                      maxLength={MAX_COLLECTION_NAME_LENGTH}
                      value={inlineCollectionName}
                      onChange={(e) => setInlineCollectionName(e.target.value)}
                      placeholder="New collection name..."
                      disabled={inlineCreateSaving}
                      className="block w-full rounded-md border border-rack-border bg-rack-surface px-2.5 py-1.5 text-xs text-rack-text focus:border-rack-accent focus:outline-hidden"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsCreatingInlineCollection(false);
                          setInlineCollectionName('');
                        }}
                        disabled={inlineCreateSaving}
                        className="cursor-pointer text-[11px] font-medium text-rack-muted hover:text-rack-text"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={inlineCreateSaving}
                        className="cursor-pointer rounded bg-rack-text px-2.5 py-1 text-[11px] font-medium text-white hover:bg-rack-text/90 disabled:opacity-60"
                      >
                        {inlineCreateSaving ? 'Creating...' : 'Create'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsCreatingInlineCollection(true)}
                    disabled={collectionSaving}
                    className="cursor-pointer text-xs font-medium text-rack-accent hover:underline"
                  >
                    + Create new collection
                  </button>
                )}

                <div className="flex items-center justify-end gap-2 border-t border-rack-border/80 pt-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIsCollectionPickerOpen(false);
                      setIsCreatingInlineCollection(false);
                    }}
                    disabled={collectionSaving || inlineCreateSaving}
                    className="cursor-pointer rounded-md border border-rack-border bg-rack-surface px-3 py-1.5 text-xs font-medium text-rack-muted hover:text-rack-text"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveCollections}
                    disabled={collectionSaving || inlineCreateSaving}
                    className="cursor-pointer rounded-md bg-rack-accent px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rack-accent-hover disabled:opacity-60"
                  >
                    {collectionSaving ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </div>
            ) : memberCollections.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {memberCollections.map((col) => (
                  <span
                    key={col.id}
                    className="rounded-full border border-rack-border bg-rack-surface px-2.5 py-0.5 text-xs font-medium text-rack-text"
                  >
                    {col.name}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-rack-muted">Not in any collection yet.</p>
            )}

            {collectionFeedback && (
              <p
                role="status"
                className={`text-xs font-medium ${
                  collectionFeedback.type === 'success' ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {collectionFeedback.message}
              </p>
            )}
          </div>

          {/* Core Attributes Grid */}
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg border border-rack-border/80 bg-rack-bg p-3">
              <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-rack-muted">
                Item Type
              </dt>
              <dd className="mt-1 font-medium capitalize text-rack-text">
                {item.item_type || 'Not specified'}
              </dd>
            </div>

            <div className="rounded-lg border border-rack-border/80 bg-rack-bg p-3">
              <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-rack-muted">
                Pattern
              </dt>
              <dd className="mt-1 font-medium text-rack-text">
                {item.pattern ? formatOptionLabel(item.pattern) : 'Not specified'}
              </dd>
            </div>

            <div className="rounded-lg border border-rack-border/80 bg-rack-bg p-3">
              <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-rack-muted">
                Primary Colour
              </dt>
              <dd className="mt-1.5 flex items-center gap-2 font-medium text-rack-text">
                <span
                  className={`h-3 w-3 shrink-0 rounded-full ${
                    primaryColorMeta.isLight ? 'ring-1 ring-inset ring-rack-border' : ''
                  }`}
                  style={{ backgroundColor: primaryColorMeta.hex }}
                  aria-hidden="true"
                />
                <span>{primaryColorMeta.label}</span>
              </dd>
            </div>

            <div className="rounded-lg border border-rack-border/80 bg-rack-bg p-3">
              <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-rack-muted">
                Brand
              </dt>
              <dd className="mt-1 font-medium text-rack-text">
                {item.brand?.trim() || 'Not specified'}
              </dd>
            </div>
          </dl>

          {/* Secondary Colours */}
          <div className="space-y-2">
            <h3 className="text-[10.5px] font-semibold uppercase tracking-wider text-rack-muted">
              Secondary Colours
            </h3>
            {secondaryColors.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {secondaryColors.map((color) => {
                  const meta = getColorMeta(color);
                  return (
                    <span
                      key={color}
                      className="inline-flex items-center gap-1.5 rounded-full border border-rack-border bg-rack-bg px-2.5 py-1 text-xs text-rack-text"
                    >
                      <span
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                          meta.isLight ? 'ring-1 ring-inset ring-rack-border' : ''
                        }`}
                        style={{ backgroundColor: meta.hex }}
                        aria-hidden="true"
                      />
                      <span>{meta.label}</span>
                    </span>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-rack-muted">None</p>
            )}
          </div>

          {/* Style Tags */}
          <div className="space-y-2">
            <h3 className="text-[10.5px] font-semibold uppercase tracking-wider text-rack-muted">
              Style Tags
            </h3>
            {item.styles && item.styles.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {item.styles.map((style) => (
                  <span
                    key={style}
                    className="rounded-md border border-rack-border bg-rack-bg px-2.5 py-1 text-xs font-medium capitalize text-rack-text"
                  >
                    {formatOptionLabel(style)}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-rack-muted">None</p>
            )}
          </div>

          {/* Season */}
          <div className="space-y-2">
            <h3 className="text-[10.5px] font-semibold uppercase tracking-wider text-rack-muted">
              Season
            </h3>
            {seasons.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {seasons.map((season) => (
                  <span
                    key={season}
                    className="rounded-md border border-rack-border bg-rack-bg px-2.5 py-1 text-xs font-medium capitalize text-rack-text"
                  >
                    {formatOptionLabel(season)}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-rack-muted">Not specified</p>
            )}
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <h3 className="text-[10.5px] font-semibold uppercase tracking-wider text-rack-muted">
              Notes
            </h3>
            <p className="rounded-lg border border-rack-border/80 bg-rack-bg px-3.5 py-2.5 text-xs leading-relaxed text-rack-text">
              {item.notes?.trim() || 'No notes added.'}
            </p>
          </div>

          {/* Archive / Restore Section */}
          <div className="space-y-2.5 border-t border-rack-border/80 pt-5">
            <button
              type="button"
              onClick={handleArchiveAction}
              disabled={isBusy}
              className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-rack-border bg-rack-bg px-4 py-2.5 text-xs font-medium text-rack-text transition-colors hover:border-rack-accent/40 hover:bg-rack-surface disabled:cursor-wait disabled:opacity-60"
            >
              {isArchived ? (
                <>
                  <svg
                    className="h-4 w-4 shrink-0"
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
                  <span>{archiveSaving ? 'Restoring...' : 'Restore to wardrobe'}</span>
                </>
              ) : (
                <>
                  <svg
                    className="h-4 w-4 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.75}
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="m20.25 7.5-.625 10.632a2.25 2.25 0 0 1-2.247 2.118H6.622a2.25 2.25 0 0 1-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125Z"
                    />
                  </svg>
                  <span>{archiveSaving ? 'Archiving...' : 'Archive item'}</span>
                </>
              )}
            </button>
            <p className="text-[11px] leading-relaxed text-rack-muted">
              {isArchived
                ? 'Restoring returns this item to your active wardrobe with its photo, tags, and collections intact.'
                : 'Archiving hides this item from your active wardrobe, collections, and dashboard without deleting it.'}
            </p>
          </div>

          {/* Subtle Permanent Delete Trigger */}
          <div className="border-t border-rack-border/80 pt-4">
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              disabled={isBusy}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-red-600 transition-colors hover:text-red-700 disabled:opacity-60"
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
                  d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
                />
              </svg>
              <span>Delete permanently</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Permanent Deletion Confirmation Dialog */}
      {confirmDeleteOpen && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
          className="fixed inset-0 z-60 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-md rounded-xl border border-rack-border bg-rack-surface p-6 shadow-xl">
            <h3 id="delete-confirm-title" className="text-base font-semibold text-rack-text">
              Delete &ldquo;{item.item_name}&rdquo; permanently?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-rack-muted">
              This action is irreversible and will permanently delete the clothing item record and
              its stored photo from Rack.
              {!isArchived
                ? ' If you only want to hide it from your active wardrobe, you can archive it instead.'
                : ''}
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                disabled={isDeleting}
                className="cursor-pointer rounded-lg border border-rack-border bg-rack-surface px-3.5 py-2 text-xs font-medium text-rack-muted hover:text-rack-text disabled:opacity-60"
              >
                Cancel
              </button>
              {!isArchived && (
                <button
                  type="button"
                  onClick={handleArchiveAction}
                  disabled={isDeleting || archiveSaving}
                  className="cursor-pointer rounded-lg border border-rack-border bg-rack-bg px-3.5 py-2 text-xs font-medium text-rack-text hover:border-rack-accent/40 disabled:opacity-60"
                >
                  Archive instead
                </button>
              )}
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-wait disabled:opacity-60"
              >
                {isDeleting ? 'Deleting...' : 'Delete permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
