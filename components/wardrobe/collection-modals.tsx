'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { getCategoryStyle } from '@/lib/constants/category-colors';
import type { WardrobeCollection, WardrobeItem } from '@/types/clothing';
import { getCategoryTabs } from './wardrobe-utils';

export const MAX_COLLECTION_NAME_LENGTH = 60;

interface CollectionFormModalProps {
  mode: 'create' | 'rename';
  initialName?: string;
  existingCollections: WardrobeCollection[];
  editingCollectionId?: string;
  serifClassName: string;
  onSubmit: (trimmedName: string) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

export function CollectionFormModal({
  mode,
  initialName = '',
  existingCollections,
  editingCollectionId,
  serifClassName,
  onSubmit,
  onClose,
}: CollectionFormModalProps) {
  const [name, setName] = useState(initialName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, saving]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (saving) return;

    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter a collection name.');
      return;
    }

    if (trimmed.length > MAX_COLLECTION_NAME_LENGTH) {
      setError(`Collection name must be ${MAX_COLLECTION_NAME_LENGTH} characters or fewer.`);
      return;
    }

    const duplicate = existingCollections.some(
      (col) =>
        col.id !== editingCollectionId &&
        col.name.trim().toLowerCase() === trimmed.toLowerCase()
    );

    if (duplicate) {
      setError('You already have a collection with that name.');
      return;
    }

    setSaving(true);
    setError(null);

    const result = await onSubmit(trimmed);
    setSaving(false);

    if (result.ok) {
      onClose();
    } else {
      setError(result.error || 'Could not save collection. Please try again.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="collection-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-xl border border-rack-border bg-rack-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2
          id="collection-modal-title"
          className={`${serifClassName} text-2xl font-normal text-rack-text`}
        >
          {mode === 'create' ? 'Create a collection.' : 'Rename collection.'}
        </h2>
        <p className="mt-1 text-xs text-rack-muted">
          {mode === 'create'
            ? 'Group pieces by season, occasion, or styling theme.'
            : 'Choose a new name for this collection.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="collection-name-input" className="block text-xs font-medium text-rack-text">
              Collection name
            </label>
            <input
              id="collection-name-input"
              ref={inputRef}
              type="text"
              maxLength={MAX_COLLECTION_NAME_LENGTH}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError(null);
              }}
              disabled={saving}
              placeholder="e.g. Autumn Layers"
              className="mt-1.5 block w-full rounded-lg border border-rack-border bg-rack-bg px-3 py-2 text-sm text-rack-text placeholder:text-rack-muted/60 focus:border-rack-accent focus:outline-hidden disabled:opacity-60"
            />
            <div className="mt-1 flex items-center justify-between text-[11px] text-rack-muted">
              <span>{error ? <span className="text-red-600">{error}</span> : '\u00A0'}</span>
              <span className="tabular-nums">
                {name.trim().length}/{MAX_COLLECTION_NAME_LENGTH}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="cursor-pointer rounded-lg border border-rack-border bg-rack-surface px-4 py-2 text-xs font-medium text-rack-muted hover:text-rack-text disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="cursor-pointer rounded-lg bg-rack-accent px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-rack-accent-hover disabled:cursor-wait disabled:opacity-60"
            >
              {saving
                ? mode === 'create'
                  ? 'Creating...'
                  : 'Saving...'
                : mode === 'create'
                ? 'Create'
                : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface DeleteCollectionModalProps {
  collection: WardrobeCollection;
  onConfirm: () => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

export function DeleteCollectionModal({
  collection,
  onConfirm,
  onClose,
}: DeleteCollectionModalProps) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !deleting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [deleting, onClose]);

  const handleDelete = async () => {
    if (deleting) return;
    setDeleting(true);
    setError(null);
    const result = await onConfirm();
    setDeleting(false);
    if (result.ok) {
      onClose();
    } else {
      setError(result.error || 'Could not delete collection.');
    }
  };

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="delete-collection-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
      onClick={() => {
        if (!deleting) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-xl border border-rack-border bg-rack-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="delete-collection-title" className="text-base font-semibold text-rack-text">
          Delete &ldquo;{collection.name}&rdquo;?
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-rack-muted">
          Deleting this collection will not delete any clothing items from your wardrobe.
        </p>

        {error && (
          <p role="alert" className="mt-3 text-xs text-red-600">
            {error}
          </p>
        )}

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="cursor-pointer rounded-lg border border-rack-border bg-rack-surface px-4 py-2 text-xs font-medium text-rack-muted hover:text-rack-text disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-red-700 disabled:cursor-wait disabled:opacity-60"
          >
            {deleting ? 'Deleting...' : 'Delete collection'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface AddItemsToCollectionModalProps {
  collection: WardrobeCollection;
  activeItems: WardrobeItem[];
  existingMemberIds: ReadonlySet<string>;
  signedUrlMap: Record<string, string>;
  serifClassName: string;
  onAddItems: (itemIds: string[]) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

export function AddItemsToCollectionModal({
  collection,
  activeItems,
  existingMemberIds,
  signedUrlMap,
  serifClassName,
  onAddItems,
  onClose,
}: AddItemsToCollectionModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, saving]);

  const categoryTabs = useMemo(() => getCategoryTabs(activeItems), [activeItems]);

  const filteredItems = useMemo(() => {
    const tokens = searchQuery.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return activeItems.filter((item) => {
      const cat = (item.category || '').trim().toLowerCase();
      if (selectedCategory !== 'all' && cat !== selectedCategory) return false;
      if (tokens.length > 0) {
        const corpus = [
          item.item_name,
          cat,
          getCategoryStyle(cat).label,
          item.item_type,
          item.primary_color,
          ...(item.secondary_colors ?? []),
          ...(item.styles ?? []),
          item.pattern,
          item.brand ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!tokens.every((t) => corpus.includes(t))) return false;
      }
      return true;
    });
  }, [activeItems, searchQuery, selectedCategory]);

  const toggleSelect = (itemId: string) => {
    if (existingMemberIds.has(itemId) || saving) return;
    setSelectedIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  };

  const handleSubmit = async () => {
    if (saving || selectedIds.length === 0) return;
    setSaving(true);
    setError(null);
    const result = await onAddItems(selectedIds);
    setSaving(false);
    if (result.ok) {
      onClose();
    } else {
      setError(result.error || 'Could not add selected items.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-items-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-rack-border bg-rack-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-rack-border px-6 py-4">
          <div>
            <h2
              id="add-items-modal-title"
              className={`${serifClassName} text-2xl font-normal text-rack-text`}
            >
              Add items to {collection.name}
            </h2>
            <p className="mt-0.5 text-xs text-rack-muted">
              Select active pieces from your wardrobe to include in this collection.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!saving) onClose();
            }}
            aria-label="Close picker"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-rack-border bg-rack-bg text-rack-muted hover:text-rack-text"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Search & Category Filters */}
        <div className="space-y-3 border-b border-rack-border/80 bg-rack-bg/50 px-6 py-3.5">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search active wardrobe..."
            className="h-9 w-full rounded-lg border border-rack-border bg-rack-surface px-3 text-xs text-rack-text placeholder:text-rack-muted/70 focus:border-rack-accent focus:outline-hidden"
          />

          <div className="flex flex-wrap gap-1.5">
            {categoryTabs.map((tab) => {
              const active = selectedCategory === tab.key;
              const style = tab.key !== 'all' ? getCategoryStyle(tab.key) : null;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setSelectedCategory(tab.key)}
                  style={
                    !active && style
                      ? { backgroundColor: style.bgHex, color: style.textHex }
                      : undefined
                  }
                  className={[
                    'cursor-pointer rounded-full border px-3 py-1 text-[11px] font-medium transition-colors',
                    active
                      ? 'border-rack-accent bg-rack-accent text-white'
                      : tab.key === 'all'
                      ? 'border-rack-border bg-rack-surface text-rack-muted'
                      : 'border-black/5',
                  ].join(' ')}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Picker Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}

          {activeItems.length === 0 ? (
            <p className="py-10 text-center text-xs text-rack-muted">
              No active clothing items available to add.
            </p>
          ) : filteredItems.length === 0 ? (
            <p className="py-10 text-center text-xs text-rack-muted">
              No active items match your search or category filter.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {filteredItems.map((item) => {
                const alreadyAdded = existingMemberIds.has(item.id);
                const selected = selectedIds.includes(item.id);
                const imageUrl = signedUrlMap[item.image_url] ?? '';

                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={alreadyAdded || saving}
                    onClick={() => toggleSelect(item.id)}
                    aria-pressed={selected}
                    className={[
                      'relative flex flex-col overflow-hidden rounded-lg border text-left transition-colors',
                      alreadyAdded
                        ? 'cursor-default border-rack-border/70 bg-rack-bg/70 opacity-65'
                        : selected
                        ? 'cursor-pointer border-rack-accent bg-rack-accent/5 ring-1 ring-rack-accent'
                        : 'cursor-pointer border-rack-border bg-rack-surface hover:border-rack-accent/40',
                    ].join(' ')}
                  >
                    <div className="relative aspect-[4/5] w-full bg-rack-bg">
                      {imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={imageUrl}
                          alt={item.item_name}
                          className="h-full w-full object-contain p-2"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[11px] text-rack-muted">
                          No preview
                        </div>
                      )}

                      {alreadyAdded ? (
                        <span className="absolute top-2 right-2 rounded-full bg-rack-text/80 px-2 py-0.5 text-[10px] font-medium text-white">
                          Added
                        </span>
                      ) : (
                        <span
                          aria-hidden="true"
                          className={[
                            'absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full border text-[10px]',
                            selected
                              ? 'border-rack-accent bg-rack-accent text-white'
                              : 'border-rack-border bg-rack-surface/90 text-transparent',
                          ].join(' ')}
                        >
                          ✓
                        </span>
                      )}
                    </div>

                    <div className="p-2.5">
                      <p className="line-clamp-1 text-xs font-medium text-rack-text">
                        {item.item_name}
                      </p>
                      <p className="mt-0.5 text-[11px] capitalize text-rack-muted">
                        {getCategoryStyle(item.category).label}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-rack-border bg-rack-surface px-6 py-4">
          <span className="text-xs tabular-nums text-rack-muted">
            {selectedIds.length} {selectedIds.length === 1 ? 'item' : 'items'} selected
          </span>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="cursor-pointer rounded-lg border border-rack-border bg-rack-surface px-4 py-2 text-xs font-medium text-rack-muted hover:text-rack-text disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={saving || selectedIds.length === 0}
              className="cursor-pointer rounded-lg bg-rack-accent px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-rack-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? 'Adding...' : 'Add selected items'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
