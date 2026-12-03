import { CATEGORIES } from '@/lib/constants/clothing';
import { getCategoryStyle } from '@/lib/constants/category-colors';
import type { WardrobeItem } from '@/types/clothing';

export interface CategoryStat {
  key: string;
  label: string;
  count: number;
  barColor: string;
  badgeBg: string;
  badgeText: string;
}

export interface ColorSwatchStat {
  colorKey: string;
  label: string;
  count: number;
  hex: string;
  isLight: boolean;
  percent: number;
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
  maroon: { hex: '#69212A' },
  green: { hex: '#465D4C' },
  olive: { hex: '#636847' },
  yellow: { hex: '#DFC26E', isLight: true },
  brown: { hex: '#6D4C3D' },
  tan: { hex: '#B9987A' },
  khaki: { hex: '#B6A587' },
  beige: { hex: '#DDD1C2', isLight: true },
  cream: { hex: '#F0E8DC', isLight: true },
  ivory: { hex: '#F6F1E7', isLight: true },
  pink: { hex: '#D49BA4' },
  purple: { hex: '#6D5573' },
  orange: { hex: '#C77049' },
  other: { hex: '#B8AEA8', isLight: true },
};

export function extractFirstName(metadata: unknown): string | null {
  if (typeof metadata !== 'object' || metadata === null) return null;
  const fullName = (metadata as Record<string, unknown>).full_name;
  if (typeof fullName !== 'string') return null;
  const trimmed = fullName.trim();
  if (!trimmed) return null;
  return trimmed.split(/\s+/)[0] ?? null;
}

function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Deterministically picks up to `limit` discovery items per calendar day (`dateKey`),
 * excluding items already shown in Recently Added and prioritizing distinct categories.
 */
export function selectDiscoveryItems(
  items: WardrobeItem[],
  excludeIds: ReadonlySet<string>,
  dateKey: string,
  limit = 4
): WardrobeItem[] {
  const eligible = items.filter((item) => !excludeIds.has(item.id));
  if (eligible.length === 0) {
    return [];
  }
  if (eligible.length <= limit) {
    return eligible;
  }

  // Daily deterministic ordering across eligible items
  const dailyOrdered = [...eligible].sort((a, b) => {
    const diff = hashSeed(`${dateKey}:${a.id}`) - hashSeed(`${dateKey}:${b.id}`);
    return diff !== 0 ? diff : a.id.localeCompare(b.id);
  });

  const byCategory = new Map<string, WardrobeItem[]>();
  for (const item of dailyOrdered) {
    const key = item.category || 'other';
    const list = byCategory.get(key) ?? [];
    list.push(item);
    byCategory.set(key, list);
  }

  // Daily deterministic category priority order
  const orderedCategories = Array.from(byCategory.keys()).sort((a, b) => {
    const diff = hashSeed(`${dateKey}:cat:${a}`) - hashSeed(`${dateKey}:cat:${b}`);
    return diff !== 0 ? diff : a.localeCompare(b);
  });

  const selected: WardrobeItem[] = [];
  const selectedIds = new Set<string>();

  // First pass: pick one item per distinct category
  for (const cat of orderedCategories) {
    if (selected.length >= limit) break;
    const candidate = byCategory.get(cat)?.[0];
    if (candidate) {
      selected.push(candidate);
      selectedIds.add(candidate.id);
    }
  }

  // Second pass: fill remaining slots from remaining daily-ordered eligible items
  if (selected.length < limit) {
    for (const item of dailyOrdered) {
      if (selected.length >= limit) break;
      if (!selectedIds.has(item.id)) {
        selected.push(item);
        selectedIds.add(item.id);
      }
    }
  }

  return selected;
}

export function buildCategoryBreakdown(items: WardrobeItem[]): CategoryStat[] {
  const counts = new Map<string, number>();

  for (const cat of CATEGORIES) {
    counts.set(cat, 0);
  }

  for (const item of items) {
    const key = (item.category || 'other').toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const entries = Array.from(counts.entries())
    .sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return a[0].localeCompare(b[0]);
    })
    .map(([key, count]) => {
      const style = getCategoryStyle(key);
      return {
        key,
        label: style.label,
        count,
        barColor: style.textHex,
        badgeBg: style.bgHex,
        badgeText: style.textHex,
      };
    });

  return entries;
}

export function buildColorPalette(items: WardrobeItem[]): ColorSwatchStat[] {
  if (items.length === 0) return [];

  const counts = new Map<string, number>();
  for (const item of items) {
    const raw = (item.primary_color || 'other').trim().toLowerCase() || 'other';
    counts.set(raw, (counts.get(raw) ?? 0) + 1);
  }

  const total = items.length;
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([colorKey, count]) => {
      const mapped = COLOR_HEX_MAP[colorKey] ?? COLOR_HEX_MAP.other;
      return {
        colorKey,
        label: colorKey.charAt(0).toUpperCase() + colorKey.slice(1),
        count,
        hex: mapped.hex,
        isLight: Boolean(mapped.isLight),
        percent: (count / total) * 100,
      };
    });
}
