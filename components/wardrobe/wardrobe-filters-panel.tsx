'use client';

import { useEffect, useRef, useState } from 'react';
import {
  EMPTY_ADVANCED_FILTERS,
  formatOptionLabel,
  getColorMeta,
  type WardrobeAdvancedFilters,
} from './wardrobe-utils';

interface WardrobeFiltersPanelProps {
  initialFilters: WardrobeAdvancedFilters;
  options: {
    colors: string[];
    styles: string[];
    patterns: string[];
    seasons: string[];
  };
  onApply: (filters: WardrobeAdvancedFilters) => void;
  onClearAll: () => void;
  onClose: () => void;
}

function toggleValue(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function WardrobeFiltersPanel({
  initialFilters,
  options,
  onApply,
  onClearAll,
  onClose,
}: WardrobeFiltersPanelProps) {
  const [draft, setDraft] = useState<WardrobeAdvancedFilters>(initialFilters);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-filters-trigger="true"]')) return;
      if (panelRef.current && !panelRef.current.contains(target)) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [onClose]);

  const draftCount =
    draft.colors.length +
    draft.styles.length +
    draft.patterns.length +
    draft.seasons.length;

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Advanced wardrobe filters"
      className="mt-3 rounded-xl border border-rack-border bg-rack-surface p-5 shadow-[0_14px_34px_-18px_rgba(23,23,23,0.16)]"
    >
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        {/* Colour Swatches */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-rack-muted">
            Colour
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {options.colors.map((colorKey) => {
              const meta = getColorMeta(colorKey);
              const selected = draft.colors.includes(colorKey);
              return (
                <button
                  key={colorKey}
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      colors: toggleValue(prev.colors, colorKey),
                    }))
                  }
                  aria-pressed={selected}
                  className={[
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors',
                    selected
                      ? 'border-rack-accent bg-rack-accent/10 font-medium text-rack-accent'
                      : 'border-rack-border bg-rack-bg text-rack-text hover:border-rack-accent/40',
                  ].join(' ')}
                >
                  <span
                    className={`h-3 w-3 shrink-0 rounded-full ${
                      meta.isLight ? 'ring-1 ring-inset ring-rack-border' : ''
                    }`}
                    style={{ backgroundColor: meta.hex }}
                    aria-hidden="true"
                  />
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Style Pills */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-rack-muted">
            Style
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {options.styles.map((style) => {
              const selected = draft.styles.includes(style);
              return (
                <button
                  key={style}
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      styles: toggleValue(prev.styles, style),
                    }))
                  }
                  aria-pressed={selected}
                  className={[
                    'cursor-pointer rounded-full border px-2.5 py-1 text-xs transition-colors',
                    selected
                      ? 'border-rack-accent bg-rack-accent text-white font-medium'
                      : 'border-rack-border bg-rack-bg text-rack-text hover:border-rack-accent/40',
                  ].join(' ')}
                >
                  {formatOptionLabel(style)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Pattern Options */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-rack-muted">
            Pattern
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {options.patterns.map((pattern) => {
              const selected = draft.patterns.includes(pattern);
              return (
                <button
                  key={pattern}
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      patterns: toggleValue(prev.patterns, pattern),
                    }))
                  }
                  aria-pressed={selected}
                  className={[
                    'cursor-pointer rounded-full border px-2.5 py-1 text-xs transition-colors',
                    selected
                      ? 'border-rack-accent bg-rack-accent text-white font-medium'
                      : 'border-rack-border bg-rack-bg text-rack-text hover:border-rack-accent/40',
                  ].join(' ')}
                >
                  {formatOptionLabel(pattern)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Season Options */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-rack-muted">
            Season
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {options.seasons.map((season) => {
              const selected = draft.seasons.includes(season);
              return (
                <button
                  key={season}
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      seasons: toggleValue(prev.seasons, season),
                    }))
                  }
                  aria-pressed={selected}
                  className={[
                    'cursor-pointer rounded-full border px-2.5 py-1 text-xs transition-colors',
                    selected
                      ? 'border-rack-accent bg-rack-accent text-white font-medium'
                      : 'border-rack-border bg-rack-bg text-rack-text hover:border-rack-accent/40',
                  ].join(' ')}
                >
                  {formatOptionLabel(season)}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-rack-border/80 pt-4">
        <button
          type="button"
          onClick={() => {
            setDraft(EMPTY_ADVANCED_FILTERS);
            onClearAll();
          }}
          className="cursor-pointer text-xs font-medium text-rack-muted transition-colors hover:text-rack-text"
        >
          Clear all
        </button>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-rack-border bg-rack-surface px-3.5 py-1.5 text-xs font-medium text-rack-muted transition-colors hover:bg-rack-bg hover:text-rack-text"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onApply(draft)}
            className="cursor-pointer rounded-lg bg-rack-accent px-4 py-1.5 text-xs font-medium text-white transition-colors hover:bg-rack-accent-hover"
          >
            Apply filters{draftCount > 0 ? ` (${draftCount})` : ''}
          </button>
        </div>
      </div>
    </div>
  );
}
