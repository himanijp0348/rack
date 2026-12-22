import { formatOutfitTagLabel } from '@/lib/constants/outfits';
import type {
  OutfitCompositionItem,
  OutfitRecord,
  OutfitSortOption,
  OutfitWithItems,
  WardrobeItem,
} from '@/types/clothing';

export function isMissingOutfitsSchemaError(
  error: { code?: string; message?: string } | null | undefined
): boolean {
  if (!error) return false;
  return (
    error.code === '42P01' ||
    error.code === 'PGRST202' ||
    error.code === 'PGRST205' ||
    Boolean(error.message?.includes('does not exist')) ||
    Boolean(error.message?.includes('schema cache'))
  );
}

interface RawOutfitItemRow {
  id: string;
  outfit_id: string;
  item_id: string;
  position_x: number | string;
  position_y: number | string;
  width: number | string;
  height: number | string;
  rotation: number | string;
  layer_order: number | string;
  created_at: string;
}

function toFiniteNumber(value: number | string | null | undefined, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(num) ? num : fallback;
}

export function hydrateOutfitsWithItems(
  rawOutfits: OutfitRecord[],
  rawOutfitItems: RawOutfitItemRow[],
  wardrobeItems: WardrobeItem[]
): OutfitWithItems[] {
  const itemsById = new Map(wardrobeItems.map((item) => [item.id, item]));
  const itemsByOutfit = new Map<string, OutfitCompositionItem[]>();

  for (const row of rawOutfitItems) {
    const entry: OutfitCompositionItem = {
      id: row.id,
      outfit_id: row.outfit_id,
      item_id: row.item_id,
      position_x: toFiniteNumber(row.position_x, 0.5),
      position_y: toFiniteNumber(row.position_y, 0.5),
      width: Math.max(0.05, toFiniteNumber(row.width, 0.35)),
      height: Math.max(0.05, toFiniteNumber(row.height, 0.35)),
      rotation: toFiniteNumber(row.rotation, 0),
      layer_order: Math.round(toFiniteNumber(row.layer_order, 1)),
      item: itemsById.get(row.item_id) ?? null,
    };

    const list = itemsByOutfit.get(row.outfit_id) ?? [];
    list.push(entry);
    itemsByOutfit.set(row.outfit_id, list);
  }

  return rawOutfits.map((outfit) => {
    const composed = (itemsByOutfit.get(outfit.id) ?? []).sort(
      (a, b) => a.layer_order - b.layer_order
    );
    return {
      ...outfit,
      style_tags: Array.isArray(outfit.style_tags) ? outfit.style_tags : [],
      items: composed,
    };
  });
}

export function filterAndSortOutfits(
  outfits: OutfitWithItems[],
  options: {
    tab: 'all' | 'favorites';
    searchQuery: string;
    sortBy: OutfitSortOption;
  }
): OutfitWithItems[] {
  const tokens = options.searchQuery
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const filtered = outfits.filter((outfit) => {
    if (options.tab === 'favorites' && !outfit.is_favorite) {
      return false;
    }

    if (tokens.length > 0) {
      const tagCorpus = (outfit.style_tags ?? []).flatMap((tag) => [
        tag,
        formatOutfitTagLabel(tag),
      ]);
      const corpus = [
        outfit.name,
        outfit.occasion ?? '',
        outfit.occasion ? formatOutfitTagLabel(outfit.occasion) : '',
        ...tagCorpus,
      ]
        .join(' ')
        .toLowerCase();

      if (!tokens.every((token) => corpus.includes(token))) {
        return false;
      }
    }

    return true;
  });

  return filtered
    .map((outfit, index) => ({ outfit, index }))
    .sort((a, b) => {
      let cmp = 0;

      switch (options.sortBy) {
        case 'newest':
          cmp = Date.parse(b.outfit.created_at) - Date.parse(a.outfit.created_at);
          break;
        case 'oldest':
          cmp = Date.parse(a.outfit.created_at) - Date.parse(b.outfit.created_at);
          break;
        case 'alpha-asc':
          cmp = a.outfit.name.localeCompare(b.outfit.name, undefined, {
            sensitivity: 'base',
          });
          break;
        case 'alpha-desc':
          cmp = b.outfit.name.localeCompare(a.outfit.name, undefined, {
            sensitivity: 'base',
          });
          break;
      }

      return cmp !== 0 ? cmp : a.index - b.index;
    })
    .map((entry) => entry.outfit);
}

/**
 * Generates signed URLs once for private wardrobe-images storage paths.
 */
export async function createSignedWardrobeUrlMap(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  items: Pick<WardrobeItem, 'image_url'>[]
): Promise<Record<string, string>> {
  const imagePaths = Array.from(new Set(items.map((item) => item.image_url).filter(Boolean)));
  const signedUrlMap: Record<string, string> = {};

  if (imagePaths.length === 0) {
    return signedUrlMap;
  }

  const { data: signedUrlsData, error: signedUrlsError } = await supabase.storage
    .from('wardrobe-images')
    .createSignedUrls(imagePaths, 60 * 60);

  if (!signedUrlsError && Array.isArray(signedUrlsData)) {
    for (const result of signedUrlsData) {
      if (result.signedUrl && result.path) {
        signedUrlMap[result.path] = result.signedUrl;
      }
    }
  }

  return signedUrlMap;
}
