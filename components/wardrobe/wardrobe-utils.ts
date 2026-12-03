import {
  CATEGORIES,
  PATTERNS,
  PRIMARY_COLORS,
  SEASONS,
  STYLES,
} from '@/lib/constants/clothing';
import { getCategoryStyle } from '@/lib/constants/category-colors';
import type { WardrobeItem } from '@/types/clothing';

export type WardrobeViewMode = 'grid' | 'compact' | 'list';

export type WardrobeSortOption =
  | 'newest'
  | 'oldest'
  | 'name-asc'
  | 'name-desc'
  | 'category'
  | 'favorites';

export interface WardrobeAdvancedFilters {
  colors: string[];
  styles: string[];
  patterns: string[];
  seasons: string[];
}

export const EMPTY_ADVANCED_FILTERS: WardrobeAdvancedFilters = {
  colors: [],
  styles: [],
  patterns: [],
  seasons: [],
};

export function formatCategoryLabel(category: string): string {
  return getCategoryStyle(category).label;
}

const COLOR_HEX_MAP: Record<string, { hex: string; isLight?: boolean }> = {
  black: { hex: '#1C1B1A' },
  white: { hex: '#FAF8F5', isLight: true },
  grey: { hex: '#8F8B87' },
  gray: { hex: '#8F8B87' },
  navy: { hex: '#233247' },
  blue: { hex: '#4B6B8F' },
  red: { hex: '#9E333E' },
  burgundy: { hex: '#7F2934' },
  green: { hex: '#465D4C' },
  yellow: { hex: '#DFC26E', isLight: true },
  brown: { hex: '#6D4C3D' },
  beige: { hex: '#DDD1C2', isLight: true },
  pink: { hex: '#D49BA4' },
  purple: { hex: '#6D5573' },
  orange: { hex: '#C77049' },
  other: { hex: '#B8AEA8', isLight: true },
};

export function formatOptionLabel(value: string): string {
  return value
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function getColorMeta(color: string): { hex: string; isLight: boolean; label: string } {
  const key = color.trim().toLowerCase();
  const entry = COLOR_HEX_MAP[key] ?? COLOR_HEX_MAP.other;
  return {
    hex: entry.hex,
    isLight: Boolean(entry.isLight),
    label: key.charAt(0).toUpperCase() + key.slice(1),
  };
}

export function getCategoryTabs(items: WardrobeItem[]): Array<{ key: string; label: string }> {
  const orderedKeys: string[] = Array.from(CATEGORIES);
  const seen = new Set(orderedKeys);

  for (const item of items) {
    const key = (item.category || '').trim().toLowerCase();
    if (key && !seen.has(key)) {
      seen.add(key);
      orderedKeys.push(key);
    }
  }

  return [
    { key: 'all', label: 'All items' },
    ...orderedKeys.map((key) => ({
      key,
      label: formatCategoryLabel(key),
    })),
  ];
}

export function getAvailableFilterOptions(items: WardrobeItem[]) {
  const colorSet = new Set<string>(PRIMARY_COLORS);
  const styleSet = new Set<string>(STYLES);
  const patternSet = new Set<string>(PATTERNS);
  const seasonSet = new Set<string>(SEASONS);

  for (const item of items) {
    if (item.primary_color) colorSet.add(item.primary_color.toLowerCase());
    for (const c of item.secondary_colors ?? []) {
      if (c.trim()) colorSet.add(c.trim().toLowerCase());
    }
    for (const s of item.styles ?? []) {
      if (s.trim()) styleSet.add(s.trim().toLowerCase());
    }
    if (item.pattern) patternSet.add(item.pattern.toLowerCase());
    for (const season of item.season ?? []) {
      if (season.trim()) seasonSet.add(season.trim().toLowerCase());
    }
  }

  return {
    colors: Array.from(colorSet),
    styles: Array.from(styleSet),
    patterns: Array.from(patternSet),
    seasons: Array.from(seasonSet),
  };
}

export function countActiveAdvancedFilters(filters: WardrobeAdvancedFilters): number {
  return (
    filters.colors.length +
    filters.styles.length +
    filters.patterns.length +
    filters.seasons.length
  );
}

export function filterAndSortWardrobeItems(
  items: WardrobeItem[],
  options: {
    category: string;
    favoritesOnly: boolean;
    searchQuery: string;
    advanced: WardrobeAdvancedFilters;
    sortBy: WardrobeSortOption;
  }
): WardrobeItem[] {
  const tokens = options.searchQuery
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const filtered = items.filter((item) => {
    const itemCategory = (item.category || '').trim().toLowerCase();

    // 1. Category quick filter
    if (options.category !== 'all' && itemCategory !== options.category) {
      return false;
    }

    // 2. Favourites toggle
    if (options.favoritesOnly && !item.is_favorite) {
      return false;
    }

    // 3. Multi-word search across all clothing attributes
    if (tokens.length > 0) {
      const searchableCorpus = [
        item.item_name,
        itemCategory,
        formatCategoryLabel(itemCategory),
        item.item_type,
        item.primary_color,
        ...(item.secondary_colors ?? []),
        ...(item.styles ?? []),
        item.pattern,
        item.brand ?? '',
      ]
        .join(' ')
        .toLowerCase();

      const matchesAllTokens = tokens.every((token) => searchableCorpus.includes(token));
      if (!matchesAllTokens) {
        return false;
      }
    }

    // 4. Advanced Colour filter (OR within group; matches primary or secondary colours)
    if (options.advanced.colors.length > 0) {
      const itemColors = new Set([
        (item.primary_color || '').toLowerCase(),
        ...(item.secondary_colors ?? []).map((c) => c.trim().toLowerCase()),
      ]);
      const hasAnyColor = options.advanced.colors.some((c) => itemColors.has(c));
      if (!hasAnyColor) return false;
    }

    // 5. Advanced Style filter (OR within group)
    if (options.advanced.styles.length > 0) {
      const itemStyles = new Set((item.styles ?? []).map((s) => s.toLowerCase()));
      const hasAnyStyle = options.advanced.styles.some((s) => itemStyles.has(s));
      if (!hasAnyStyle) return false;
    }

    // 6. Advanced Pattern filter (OR within group)
    if (options.advanced.patterns.length > 0) {
      const itemPattern = (item.pattern || '').toLowerCase();
      if (!options.advanced.patterns.includes(itemPattern)) return false;
    }

    // 7. Advanced Season filter (OR within group)
    if (options.advanced.seasons.length > 0) {
      const itemSeasons = new Set((item.season ?? []).map((s) => s.toLowerCase()));
      const hasAnySeason = options.advanced.seasons.some((s) => itemSeasons.has(s));
      if (!hasAnySeason) return false;
    }

    return true;
  });

  // Stable sort using original index tiebreaker
  return filtered
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      let cmp = 0;

      switch (options.sortBy) {
        case 'newest':
          cmp = Date.parse(b.item.created_at) - Date.parse(a.item.created_at);
          break;
        case 'oldest':
          cmp = Date.parse(a.item.created_at) - Date.parse(b.item.created_at);
          break;
        case 'name-asc':
          cmp = a.item.item_name.localeCompare(b.item.item_name, undefined, {
            sensitivity: 'base',
          });
          break;
        case 'name-desc':
          cmp = b.item.item_name.localeCompare(a.item.item_name, undefined, {
            sensitivity: 'base',
          });
          break;
        case 'category':
          cmp = formatCategoryLabel(a.item.category).localeCompare(
            formatCategoryLabel(b.item.category),
            undefined,
            { sensitivity: 'base' }
          );
          if (cmp === 0) {
            cmp = a.item.item_name.localeCompare(b.item.item_name, undefined, {
              sensitivity: 'base',
            });
          }
          break;
        case 'favorites':
          cmp = Number(b.item.is_favorite) - Number(a.item.is_favorite);
          if (cmp === 0) {
            cmp = Date.parse(b.item.created_at) - Date.parse(a.item.created_at);
          }
          break;
      }

      return cmp !== 0 ? cmp : a.index - b.index;
    })
    .map((entry) => entry.item);
}
