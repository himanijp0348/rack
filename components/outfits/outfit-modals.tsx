'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { OutfitWithItems } from '@/types/clothing';

interface RenameOutfitModalProps {
  outfit: OutfitWithItems | null;
  onClose: () => void;
  onSubmit: (outfit: OutfitWithItems, newName: string) => Promise<string | null>;
}

function RenameOutfitDialog({
  outfit,
  onClose,
  onSubmit,
}: {
  outfit: OutfitWithItems;
  onClose: () => void;
  onSubmit: (outfit: OutfitWithItems, newName: string) => Promise<string | null>;
}) {
  const [name, setName] = useState(outfit.name);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSaving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSaving, onClose]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSaving) return;

    const trimmed = name.trim();
    if (!trimmed) {
      setError('Please enter an outfit name.');
      return;
    }

    if (trimmed.length > 100) {
      setError('Outfit name must be 100 characters or fewer.');
      return;
    }

    setError(null);
    setIsSaving(true);
    const errMessage = await onSubmit(outfit, trimmed);
    setIsSaving(false);

    if (errMessage) {
      setError(errMessage);
      return;
    }

    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-rack-text/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rename-outfit-modal-title"
      onClick={() => {
        if (!isSaving) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-rack-border bg-rack-surface p-6 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="rename-outfit-modal-title" className="text-lg font-semibold text-rack-text">
              Rename outfit
            </h2>
            <p className="mt-1 text-xs text-rack-muted">
              Give this look a fresh name without changing its pieces.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-rack-muted transition-colors hover:bg-rack-bg hover:text-rack-text disabled:cursor-not-allowed disabled:opacity-50"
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

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="outfit-rename-input" className="block text-xs font-medium text-rack-text">
              Outfit name
            </label>
            <input
              id="outfit-rename-input"
              type="text"
              autoFocus
              maxLength={100}
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g. Coffee run"
              className="mt-1.5 h-10 w-full rounded-lg border border-rack-border bg-rack-bg px-3 text-sm text-rack-text placeholder:text-rack-muted focus:border-rack-accent focus:bg-rack-surface focus:outline-none"
            />
            {error && <p className="mt-1.5 text-xs text-red-700">{error}</p>}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg border border-rack-border bg-rack-surface px-4 text-xs font-medium text-rack-text transition-colors hover:bg-rack-bg disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg bg-rack-accent px-4 text-xs font-medium text-white transition-colors hover:bg-rack-accent-hover disabled:cursor-wait disabled:opacity-70"
            >
              {isSaving ? 'Saving...' : 'Save name'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function RenameOutfitModal({ outfit, onClose, onSubmit }: RenameOutfitModalProps) {
  if (!outfit) return null;
  return (
    <RenameOutfitDialog
      key={outfit.id}
      outfit={outfit}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}

interface DeleteOutfitModalProps {
  outfit: OutfitWithItems | null;
  onClose: () => void;
  onConfirm: (outfit: OutfitWithItems) => Promise<string | null>;
}

function DeleteOutfitDialog({
  outfit,
  onClose,
  onConfirm,
}: {
  outfit: OutfitWithItems;
  onClose: () => void;
  onConfirm: (outfit: OutfitWithItems) => Promise<string | null>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isDeleting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDeleting, onClose]);

  const handleConfirm = async () => {
    if (isDeleting) return;
    setError(null);
    setIsDeleting(true);
    const errMessage = await onConfirm(outfit);
    setIsDeleting(false);

    if (errMessage) {
      setError(errMessage);
      return;
    }

    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-rack-text/40 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-outfit-modal-title"
      onClick={() => {
        if (!isDeleting) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-rack-border bg-rack-surface p-6 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="delete-outfit-modal-title" className="text-lg font-semibold text-rack-text">
          Delete &ldquo;{outfit.name}&rdquo;?
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-rack-muted">
          Deleting this outfit only removes the saved look. All of your wardrobe items and clothing
          photos remain safely in your closet.
        </p>

        {error && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg border border-rack-border bg-rack-surface px-4 text-xs font-medium text-rack-text transition-colors hover:bg-rack-bg disabled:cursor-not-allowed disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isDeleting}
            className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg bg-red-700 px-4 text-xs font-medium text-white transition-colors hover:bg-red-800 disabled:cursor-wait disabled:opacity-70"
          >
            {isDeleting ? 'Deleting...' : 'Delete outfit'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function DeleteOutfitModal({ outfit, onClose, onConfirm }: DeleteOutfitModalProps) {
  if (!outfit) return null;
  return (
    <DeleteOutfitDialog
      key={outfit.id}
      outfit={outfit}
      onClose={onClose}
      onConfirm={onConfirm}
    />
  );
}
