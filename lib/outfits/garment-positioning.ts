import { OUTFIT_STAGE_ASPECT_RATIO } from '@/lib/constants/outfits';
import {
  FULL_FRAME_BOUNDS,
  type GarmentImageMetrics,
  type NormalizedVisibleBounds,
} from '@/lib/outfits/image-bounds';
import type { GarmentTransform, WardrobeItem } from '@/types/clothing';

/**
 * Shared invisible human-proportion body anchors in normalized 3:4 portrait stage space.
 * Designed so complete flat-lay outfits stay comfortably inside safe margins
 * [0.06, 0.94] x [0.07, 0.93] with balanced spacing and zero cropping.
 */
export const BODY_ANCHORS = {
  centerX: 0.5,
  headTop: 0.07,
  head: 0.1,
  neck: 0.115,
  shoulders: 0.135,
  chest: 0.245,
  waist: 0.375,
  hips: 0.455,
  knees: 0.615,
  ankles: 0.755,
  feetBottom: 0.9,
} as const;

const SAFE_MIN_X = 0.06;
const SAFE_MAX_X = 0.94;
const SAFE_MIN_Y = 0.07;
const SAFE_MAX_Y = 0.93;

/**
 * Detailed garment role slots derived from category + item_type.
 * Designed for Stage 5.1 initial composition, outfit suggestion flat lays,
 * and reusable in Stage 5.3 auto-arrange.
 */
export type GarmentBodySlot =
  | 'hat'
  | 'eyewear'
  | 'necktie'
  | 'bowtie'
  | 'neck_accessory'
  | 'top'
  | 'vest'
  | 'outerwear_short'
  | 'outerwear_mid'
  | 'outerwear_long'
  | 'dress'
  | 'belt'
  | 'bottom_full'
  | 'bottom_shorts'
  | 'bottom_skirt'
  | 'footwear'
  | 'bag'
  | 'wrist_accessory'
  | 'other_accessory';

export type GarmentMetricsLookup = Record<string, GarmentImageMetrics | number>;

interface PlacedVisibleGarment {
  item: WardrobeItem;
  slot: GarmentBodySlot;
  visCenterX: number;
  visCenterY: number;
  visW: number;
  visH: number;
  layerOrder: number;
  metrics: GarmentImageMetrics;
}

const DEFAULT_ASPECT_BY_SLOT: Record<GarmentBodySlot, number> = {
  hat: 1.3,
  eyewear: 1.65,
  necktie: 0.28,
  bowtie: 1.7,
  neck_accessory: 0.95,
  top: 0.95,
  vest: 0.75,
  outerwear_short: 1.0,
  outerwear_mid: 0.92,
  outerwear_long: 0.72,
  dress: 0.62,
  belt: 2.0,
  bottom_full: 0.62,
  bottom_shorts: 1.05,
  bottom_skirt: 0.82,
  footwear: 1.25,
  bag: 0.95,
  wrist_accessory: 0.95,
  other_accessory: 1.0,
};

function roundCoord(value: number, decimals = 5): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function hasAnyKeyword(haystack: string, keywords: string[]): boolean {
  return keywords.some((kw) => haystack.includes(kw));
}

function isSleevelessTopType(itemType: string): boolean {
  return hasAnyKeyword(itemType, [
    'tank',
    'camisole',
    'cami',
    'sleeveless',
    'tube',
    'halter',
    'bralette',
    'crop top',
  ]);
}

function isTuckableTopType(itemType: string): boolean {
  return hasAnyKeyword(itemType, [
    'shirt',
    'button',
    'oxford',
    'dress shirt',
    'blouse',
    'polo',
    'bodysuit',
    'camisole',
    'tank',
    'turtleneck',
  ]);
}

function isCroppedTopType(itemType: string): boolean {
  return hasAnyKeyword(itemType, ['crop', 'bralette', 'tube']);
}

/**
 * Classifies a wardrobe garment into a body-relative slot using both
 * category and item_type (e.g. separating ties from necklaces, vests from coats,
 * shorts/skirts from full-length trousers).
 */
export function resolveGarmentBodySlot(
  item: Pick<WardrobeItem, 'category' | 'item_type'>
): GarmentBodySlot {
  const category = (item.category || '').trim().toLowerCase();
  const itemType = (item.item_type || '').trim().toLowerCase();

  // Check vests across both tops and outerwear so waistcoats layer properly over shirts & ties
  if (
    (category === 'outerwear' || category === 'tops' || !category) &&
    hasAnyKeyword(itemType, ['vest', 'waistcoat', 'gilet'])
  ) {
    return 'vest';
  }

  if (category === 'accessories' || !category) {
    if (hasAnyKeyword(itemType, ['bow tie', 'bowtie'])) {
      return 'bowtie';
    }
    if (hasAnyKeyword(itemType, ['necktie', 'tie', 'cravat'])) {
      return 'necktie';
    }
    if (
      hasAnyKeyword(itemType, [
        'hat',
        'cap',
        'beanie',
        'fedora',
        'beret',
        'bucket',
        'visor',
        'headband',
        'headwear',
        'turban',
        'bonnet',
      ])
    ) {
      return 'hat';
    }
    if (hasAnyKeyword(itemType, ['sunglass', 'eyeglass', 'glasses', 'shades', 'eyewear'])) {
      return 'eyewear';
    }
    if (
      hasAnyKeyword(itemType, [
        'necklace',
        'pendant',
        'choker',
        'chain',
        'scarf',
        'muffler',
        'shawl',
        'collar',
      ])
    ) {
      return 'neck_accessory';
    }
    if (hasAnyKeyword(itemType, ['belt', 'waistband', 'sash'])) {
      return 'belt';
    }
    if (
      hasAnyKeyword(itemType, [
        'bag',
        'tote',
        'handbag',
        'backpack',
        'clutch',
        'purse',
        'crossbody',
        'satchel',
        'duffel',
        'wallet',
        'pouch',
      ])
    ) {
      return 'bag';
    }
    if (hasAnyKeyword(itemType, ['watch', 'bracelet', 'bangle', 'cuff', 'ring', 'glove'])) {
      return 'wrist_accessory';
    }
    return 'other_accessory';
  }

  switch (category) {
    case 'tops':
      return 'top';
    case 'outerwear':
      if (
        hasAnyKeyword(itemType, [
          'trench',
          'overcoat',
          'parka',
          'duster',
          'long coat',
          'wool coat',
          'peacoat',
          'coat',
          'cape',
        ]) &&
        !hasAnyKeyword(itemType, ['short', 'cropped'])
      ) {
        return 'outerwear_long';
      }
      if (
        hasAnyKeyword(itemType, ['bomber', 'cropped', 'denim jacket', 'biker', 'moto', 'leather'])
      ) {
        return 'outerwear_short';
      }
      return 'outerwear_mid';
    case 'dresses':
      return 'dress';
    case 'bottoms':
      if (hasAnyKeyword(itemType, ['short', 'bermuda', 'hotpants'])) {
        return 'bottom_shorts';
      }
      if (hasAnyKeyword(itemType, ['skirt', 'skort', 'sarong'])) {
        return 'bottom_skirt';
      }
      return 'bottom_full';
    case 'shoes':
    case 'footwear':
      return 'footwear';
    default:
      return 'other_accessory';
  }
}

function getItemMetrics(
  item: Pick<WardrobeItem, 'id' | 'image_url'>,
  slot: GarmentBodySlot,
  metricsLookup?: GarmentMetricsLookup
): GarmentImageMetrics {
  const defaultMetric: GarmentImageMetrics = {
    aspectRatio: DEFAULT_ASPECT_BY_SLOT[slot],
    visibleBounds: FULL_FRAME_BOUNDS,
  };

  if (!metricsLookup) return defaultMetric;

  const entry = metricsLookup[item.id] ?? metricsLookup[item.image_url];
  if (typeof entry === 'number') {
    return Number.isFinite(entry) && entry > 0
      ? { aspectRatio: entry, visibleBounds: FULL_FRAME_BOUNDS }
      : defaultMetric;
  }

  if (entry && Number.isFinite(entry.aspectRatio) && entry.aspectRatio > 0) {
    const vb = entry.visibleBounds ?? FULL_FRAME_BOUNDS;
    return {
      aspectRatio: entry.aspectRatio,
      visibleBounds: vb,
    };
  }

  return defaultMetric;
}

/**
 * Computes visible garment stage dimensions (visW, visH) strictly preserving
 * the visible pixel aspect ratio (no stretching) within max bounds.
 */
function sizeVisibleGarment(
  metrics: GarmentImageMetrics,
  targetVisH: number,
  maxVisW: number,
  maxVisH: number
): { visW: number; visH: number } {
  const vb: NormalizedVisibleBounds = metrics.visibleBounds;
  const visiblePixelAspect = clamp(
    metrics.aspectRatio * (vb.width / vb.height),
    0.15,
    4.0
  );

  let visH = Math.min(targetVisH, maxVisH);
  let visW = visH * (visiblePixelAspect / OUTFIT_STAGE_ASPECT_RATIO);

  if (visW > maxVisW) {
    const shrink = maxVisW / visW;
    visW = maxVisW;
    visH *= shrink;
  }

  if (visH > maxVisH) {
    const shrink = maxVisH / visH;
    visH = maxVisH;
    visW *= shrink;
  }

  return {
    visW: clamp(visW, 0.03, 0.86),
    visH: clamp(visH, 0.03, 0.84),
  };
}

/**
 * Scales an already placed visible garment proportionally, preserving its
 * visible aspect ratio and updating center if anchored at top/bottom.
 */
function scalePlacedVisibleGarment(
  garment: PlacedVisibleGarment,
  factor: number,
  anchor: 'center' | 'top' | 'bottom' = 'center'
): void {
  const oldTop = garment.visCenterY - garment.visH / 2;
  const oldBottom = garment.visCenterY + garment.visH / 2;
  garment.visW *= factor;
  garment.visH *= factor;

  if (anchor === 'top') {
    garment.visCenterY = oldTop + garment.visH / 2;
  } else if (anchor === 'bottom') {
    garment.visCenterY = oldBottom - garment.visH / 2;
  }
}

/**
 * Converts desired VISIBLE garment placement back into full image box coordinates
 * compensating for transparent padding around background-removed PNGs while keeping
 * database constraints satisfied.
 */
function visiblePlacementToTransform(placed: PlacedVisibleGarment): GarmentTransform {
  const vb = placed.metrics.visibleBounds;

  let boxWidth = placed.visW / vb.width;
  let boxHeight = placed.visH / vb.height;

  // Guard database numeric constraints (width <= 2, height <= 2) on extreme padding
  const maxBox = Math.max(boxWidth, boxHeight);
  if (maxBox > 1.85) {
    const scale = 1.85 / maxBox;
    boxWidth *= scale;
    boxHeight *= scale;
  }

  const rawPosX = placed.visCenterX - (vb.centerX - 0.5) * boxWidth;
  const rawPosY = placed.visCenterY - (vb.centerY - 0.5) * boxHeight;

  return {
    item_id: placed.item.id,
    position_x: roundCoord(clamp(rawPosX, -0.45, 1.45)),
    position_y: roundCoord(clamp(rawPosY, -0.45, 1.45)),
    width: roundCoord(clamp(boxWidth, 0.04, 1.85)),
    height: roundCoord(clamp(boxHeight, 0.04, 1.85)),
    rotation: 0,
    layer_order: Math.max(1, Math.min(1000, placed.layerOrder)),
  };
}

function getTargetHeightAndConstraints(
  slot: GarmentBodySlot,
  item: WardrobeItem,
  referenceTop: PlacedVisibleGarment | null,
  referenceDress: PlacedVisibleGarment | null,
  options: { hasPeripheralItems: boolean; hasHat: boolean; hasShoes: boolean }
): {
  targetVisH: number;
  maxVisW: number;
  maxVisH: number;
  anchorMode: 'top' | 'bottom' | 'center';
  anchorY: number;
  anchorX: number;
  baseLayer: number;
} {
  const itemType = (item.item_type || '').toLowerCase();
  // Keep central column slim enough when peripheral bags/accessories exist so sides stay clear
  const upperWidthCap = options.hasPeripheralItems ? 0.42 : 0.5;
  const topStartOffset = options.hasHat ? 0.038 : 0;

  switch (slot) {
    case 'hat':
      return {
        targetVisH: 0.08,
        maxVisW: 0.21,
        maxVisH: 0.1,
        anchorMode: 'bottom',
        anchorY: BODY_ANCHORS.neck + 0.025,
        anchorX: BODY_ANCHORS.centerX,
        baseLayer: 60,
      };
    case 'eyewear':
      return {
        targetVisH: 0.062,
        maxVisW: 0.17,
        maxVisH: 0.08,
        anchorMode: 'center',
        anchorY: 0.2,
        anchorX: 0.16,
        baseLayer: 62,
      };
    case 'bowtie': {
      const collarY = referenceTop
        ? referenceTop.visCenterY - referenceTop.visH / 2 + 0.02
        : BODY_ANCHORS.neck + topStartOffset + 0.02;
      return {
        targetVisH: 0.048,
        maxVisW: 0.1,
        maxVisH: 0.06,
        anchorMode: 'center',
        anchorY: collarY,
        anchorX: BODY_ANCHORS.centerX,
        baseLayer: 27,
      };
    }
    case 'necktie': {
      const collarY = referenceTop
        ? referenceTop.visCenterY - referenceTop.visH / 2 + 0.02
        : BODY_ANCHORS.neck + topStartOffset + 0.02;
      const waistTarget = BODY_ANCHORS.waist + topStartOffset * 0.5;
      const tieH = clamp(waistTarget - collarY - 0.015, 0.16, 0.22);
      return {
        targetVisH: tieH,
        maxVisW: 0.1,
        maxVisH: 0.23,
        anchorMode: 'top',
        anchorY: collarY,
        anchorX: BODY_ANCHORS.centerX,
        baseLayer: 26,
      };
    }
    case 'neck_accessory': {
      const collarY = referenceTop
        ? referenceTop.visCenterY - referenceTop.visH / 2 + 0.008
        : BODY_ANCHORS.neck + topStartOffset + 0.006;
      return {
        targetVisH: 0.1,
        maxVisW: 0.2,
        maxVisH: 0.125,
        anchorMode: 'top',
        anchorY: collarY,
        anchorX: BODY_ANCHORS.centerX,
        baseLayer: 55,
      };
    }
    case 'top': {
      const cropped = isCroppedTopType(itemType);
      const sleeveless = isSleevelessTopType(itemType);
      const topY = (cropped ? BODY_ANCHORS.shoulders + 0.02 : BODY_ANCHORS.neck) + topStartOffset;
      const bottomTarget = cropped
        ? BODY_ANCHORS.waist + topStartOffset * 0.5 - 0.015
        : BODY_ANCHORS.waist + topStartOffset * 0.5 + 0.02;
      return {
        targetVisH: clamp(bottomTarget - topY, 0.22, 0.29),
        maxVisW: sleeveless ? 0.28 : upperWidthCap,
        maxVisH: 0.31,
        anchorMode: 'top',
        anchorY: topY,
        anchorX: BODY_ANCHORS.centerX,
        baseLayer: 20,
      };
    }
    case 'vest': {
      const baseTopY = referenceTop
        ? referenceTop.visCenterY - referenceTop.visH / 2 + 0.024
        : BODY_ANCHORS.shoulders + topStartOffset;
      const targetBottomY = BODY_ANCHORS.waist + topStartOffset * 0.5 + 0.008;
      const targetH = referenceTop
        ? clamp(targetBottomY - baseTopY, 0.19, referenceTop.visH * 0.88)
        : 0.24;
      const maxVestW = referenceTop ? clamp(referenceTop.visW * 0.68, 0.22, 0.3) : 0.28;
      return {
        targetVisH: targetH,
        maxVisW: maxVestW,
        maxVisH: 0.27,
        anchorMode: 'top',
        anchorY: baseTopY,
        anchorX: BODY_ANCHORS.centerX,
        baseLayer: 32,
      };
    }
    case 'outerwear_short': {
      const ref = referenceTop ?? referenceDress;
      const baseTopY = ref
        ? ref.visCenterY - ref.visH / 2 - 0.004
        : BODY_ANCHORS.neck + topStartOffset;
      const targetH = referenceTop ? clamp(referenceTop.visH * 1.02, 0.25, 0.31) : 0.28;
      return {
        targetVisH: targetH,
        maxVisW: options.hasPeripheralItems ? 0.44 : 0.52,
        maxVisH: 0.33,
        anchorMode: 'top',
        anchorY: baseTopY,
        anchorX: BODY_ANCHORS.centerX,
        baseLayer: 36,
      };
    }
    case 'outerwear_mid': {
      const ref = referenceTop ?? referenceDress;
      const baseTopY = ref
        ? ref.visCenterY - ref.visH / 2 - 0.005
        : BODY_ANCHORS.neck + topStartOffset;
      const targetH = referenceTop ? clamp(referenceTop.visH * 1.12, 0.28, 0.34) : 0.32;
      return {
        targetVisH: targetH,
        maxVisW: options.hasPeripheralItems ? 0.44 : 0.52,
        maxVisH: 0.36,
        anchorMode: 'top',
        anchorY: baseTopY,
        anchorX: BODY_ANCHORS.centerX,
        baseLayer: 36,
      };
    }
    case 'outerwear_long': {
      const ref = referenceTop ?? referenceDress;
      const baseTopY = ref
        ? ref.visCenterY - ref.visH / 2 - 0.006
        : BODY_ANCHORS.neck + topStartOffset;
      return {
        targetVisH: 0.41,
        maxVisW: options.hasPeripheralItems ? 0.44 : 0.52,
        maxVisH: 0.44,
        anchorMode: 'top',
        anchorY: baseTopY,
        anchorX: BODY_ANCHORS.centerX,
        baseLayer: 36,
      };
    }
    case 'dress': {
      const isMaxi = hasAnyKeyword(itemType, ['maxi', 'gown', 'long']);
      // Reserve ample bottom breathing room when shoes accompany the dress
      const targetH = options.hasShoes ? (isMaxi ? 0.58 : 0.53) : isMaxi ? 0.64 : 0.57;
      return {
        targetVisH: targetH,
        maxVisW: options.hasPeripheralItems ? 0.4 : 0.46,
        maxVisH: options.hasShoes ? 0.6 : 0.68,
        anchorMode: 'top',
        anchorY: BODY_ANCHORS.neck + topStartOffset,
        anchorX: BODY_ANCHORS.centerX,
        baseLayer: 25,
      };
    }
    case 'belt':
      return {
        targetVisH: 0.044,
        maxVisW: 0.24,
        maxVisH: 0.06,
        anchorMode: 'center',
        anchorY: BODY_ANCHORS.waist + topStartOffset * 0.5 + 0.006,
        anchorX: BODY_ANCHORS.centerX,
        baseLayer: 42,
      };
    case 'bottom_shorts':
      return {
        targetVisH: 0.2,
        maxVisW: 0.34,
        maxVisH: 0.23,
        anchorMode: 'top',
        anchorY: BODY_ANCHORS.waist + topStartOffset * 0.5,
        anchorX: BODY_ANCHORS.centerX,
        baseLayer: 18,
      };
    case 'bottom_skirt': {
      const isMini = hasAnyKeyword(itemType, ['mini']);
      const isMaxi = hasAnyKeyword(itemType, ['maxi', 'long']);
      const targetH = isMini ? 0.2 : isMaxi ? 0.36 : 0.28;
      return {
        targetVisH: targetH,
        maxVisW: 0.38,
        maxVisH: 0.39,
        anchorMode: 'top',
        anchorY: BODY_ANCHORS.waist + topStartOffset * 0.5,
        anchorX: BODY_ANCHORS.centerX,
        baseLayer: 21,
      };
    }
    case 'bottom_full':
      return {
        targetVisH: 0.375,
        maxVisW: options.hasPeripheralItems ? 0.36 : 0.4,
        maxVisH: 0.4,
        anchorMode: 'top',
        anchorY: BODY_ANCHORS.waist + topStartOffset * 0.5,
        anchorX: BODY_ANCHORS.centerX,
        baseLayer: 18,
      };
    case 'footwear':
      return {
        targetVisH: 0.1,
        maxVisW: 0.25,
        maxVisH: 0.115,
        anchorMode: 'bottom',
        anchorY: BODY_ANCHORS.feetBottom,
        anchorX: BODY_ANCHORS.centerX,
        baseLayer: 28,
      };
    case 'bag':
      return {
        targetVisH: 0.185,
        maxVisW: 0.185,
        maxVisH: 0.21,
        anchorMode: 'center',
        anchorY: BODY_ANCHORS.hips + 0.02,
        anchorX: 0.835,
        baseLayer: 50,
      };
    case 'wrist_accessory':
      return {
        targetVisH: 0.09,
        maxVisW: 0.16,
        maxVisH: 0.11,
        anchorMode: 'center',
        anchorY: 0.42,
        anchorX: 0.16,
        baseLayer: 52,
      };
    case 'other_accessory':
      return {
        targetVisH: 0.1,
        maxVisW: 0.165,
        maxVisH: 0.125,
        anchorMode: 'center',
        anchorY: 0.59,
        anchorX: 0.16,
        baseLayer: 54,
      };
  }
}

/**
 * Generates deterministic, flat-lay style garment positions using shared
 * body anchors, item_type subtypes, non-overlapping peripheral lanes, and
 * transparent alpha bounds when measured.
 */
export function arrangeOutfitGarments(
  items: WardrobeItem[],
  metricsLookup?: GarmentMetricsLookup
): GarmentTransform[] {
  if (items.length === 0) return [];

  const slotted = items.map((item) => ({
    item,
    slot: resolveGarmentBodySlot(item),
  }));

  const grouped = new Map<GarmentBodySlot, WardrobeItem[]>();
  for (const entry of slotted) {
    const arr = grouped.get(entry.slot) ?? [];
    arr.push(entry.item);
    grouped.set(entry.slot, arr);
  }

  const hasHat = (grouped.get('hat')?.length ?? 0) > 0;
  const hasShoes = (grouped.get('footwear')?.length ?? 0) > 0;
  const hasPeripheralItems =
    (grouped.get('bag')?.length ?? 0) +
      (grouped.get('eyewear')?.length ?? 0) +
      (grouped.get('wrist_accessory')?.length ?? 0) +
      (grouped.get('other_accessory')?.length ?? 0) >
    0;

  const placedAll: PlacedVisibleGarment[] = [];

  const placeSlot = (
    slot: GarmentBodySlot,
    referenceTop: PlacedVisibleGarment | null,
    referenceDress: PlacedVisibleGarment | null
  ): PlacedVisibleGarment[] => {
    const slotItems = grouped.get(slot);
    if (!slotItems || slotItems.length === 0) return [];

    const count = slotItems.length;
    const multiScale = count === 1 ? 1 : count === 2 ? 0.86 : 0.78;

    return slotItems.map((item, idx) => {
      const metrics = getItemMetrics(item, slot, metricsLookup);
      const spec = getTargetHeightAndConstraints(slot, item, referenceTop, referenceDress, {
        hasPeripheralItems,
        hasHat,
        hasShoes,
      });

      const { visW, visH } = sizeVisibleGarment(
        metrics,
        spec.targetVisH * multiScale,
        spec.maxVisW,
        spec.maxVisH
      );

      let visCenterX = spec.anchorX;
      let visCenterY =
        spec.anchorMode === 'top'
          ? spec.anchorY + visH / 2
          : spec.anchorMode === 'bottom'
            ? spec.anchorY - visH / 2
            : spec.anchorY;

      // Cascade cleanly only when MULTIPLE items share the exact same slot
      if (count > 1) {
        const centeredIdx = idx - (count - 1) / 2;
        const isPeripheral =
          slot === 'bag' ||
          slot === 'eyewear' ||
          slot === 'wrist_accessory' ||
          slot === 'other_accessory';
        const stepX = isPeripheral ? 0.025 : 0.12;
        const stepY = isPeripheral ? 0.12 : 0.02;
        visCenterX += centeredIdx * stepX;
        visCenterY += isPeripheral ? centeredIdx * stepY : Math.abs(centeredIdx) * stepY;
      }

      return {
        item,
        slot,
        visCenterX,
        visCenterY,
        visW,
        visH,
        layerOrder: spec.baseLayer + idx,
        metrics,
      };
    });
  };

  // Phase 1: Base torso / full-body silhouettes (centered on body spine)
  const placedTops = placeSlot('top', null, null);
  const placedDresses = placeSlot('dress', null, null);
  placedAll.push(...placedTops, ...placedDresses);

  const primaryTop = placedTops[0] ?? null;
  const primaryDress = placedDresses[0] ?? null;

  // Phase 2: Lower body anchored cleanly right under top waist
  const placedFullBottoms = placeSlot('bottom_full', primaryTop, primaryDress);
  const placedShorts = placeSlot('bottom_shorts', primaryTop, primaryDress);
  const placedSkirts = placeSlot('bottom_skirt', primaryTop, primaryDress);
  const allBottoms = [...placedFullBottoms, ...placedShorts, ...placedSkirts];

  if (primaryTop) {
    const topBottomY = primaryTop.visCenterY + primaryTop.visH / 2;
    for (const bottom of allBottoms) {
      // Align waist just overlapping top hem so zero awkward gap occurs
      bottom.visCenterY = topBottomY - 0.015 + bottom.visH / 2;
    }
  }

  const hasVest = (grouped.get('vest')?.length ?? 0) > 0;
  const hasBelt = (grouped.get('belt')?.length ?? 0) > 0;
  const hasTuckableTop = placedTops.some((t) =>
    isTuckableTopType((t.item.item_type || '').toLowerCase())
  );

  for (const bottom of allBottoms) {
    if (hasTuckableTop || hasVest || hasBelt) {
      bottom.layerOrder = Math.max(bottom.layerOrder, 22);
    } else {
      bottom.layerOrder = Math.min(bottom.layerOrder, 16);
    }
  }
  placedAll.push(...allBottoms);

  // Phase 3: Ties, belts, hats, and neckline pieces
  placedAll.push(
    ...placeSlot('necktie', primaryTop, primaryDress),
    ...placeSlot('bowtie', primaryTop, primaryDress),
    ...placeSlot('belt', primaryTop, primaryDress),
    ...placeSlot('hat', primaryTop, primaryDress),
    ...placeSlot('neck_accessory', primaryTop, primaryDress)
  );

  // Phase 4: Outerwear & vests scaled relative to torso garment
  placedAll.push(
    ...placeSlot('vest', primaryTop, primaryDress),
    ...placeSlot('outerwear_short', primaryTop, primaryDress),
    ...placeSlot('outerwear_mid', primaryTop, primaryDress),
    ...placeSlot('outerwear_long', primaryTop, primaryDress)
  );

  // Phase 5: Footwear explicitly separated below dresses & trousers (never overlapping dresses)
  const placedFootwear = placeSlot('footwear', primaryTop, primaryDress);
  const primaryBottom = placedFullBottoms[0] ?? placedSkirts[0] ?? placedShorts[0] ?? null;

  if (primaryDress && placedFootwear.length > 0) {
    let dressBottomY = primaryDress.visCenterY + primaryDress.visH / 2;
    const minShoeGap = 0.032;
    const maxShoeH = Math.max(...placedFootwear.map((s) => s.visH));
    const maxAllowedDressBottom = SAFE_MAX_Y - maxShoeH - minShoeGap;

    if (dressBottomY > maxAllowedDressBottom) {
      const dressTopY = primaryDress.visCenterY - primaryDress.visH / 2;
      const availableDressH = Math.max(0.32, maxAllowedDressBottom - dressTopY);
      const shrinkFactor = availableDressH / primaryDress.visH;
      if (shrinkFactor < 1) {
        scalePlacedVisibleGarment(primaryDress, shrinkFactor, 'top');
        dressBottomY = primaryDress.visCenterY + primaryDress.visH / 2;
      }
    }

    for (const shoe of placedFootwear) {
      shoe.visCenterY = dressBottomY + minShoeGap + shoe.visH / 2;
      shoe.layerOrder = Math.max(shoe.layerOrder, primaryDress.layerOrder + 1);
    }
  } else if (primaryBottom && placedFootwear.length > 0) {
    let bottomHemY = primaryBottom.visCenterY + primaryBottom.visH / 2;
    const minShoeGap = primaryBottom.slot === 'bottom_full' ? 0.016 : 0.035;
    const maxShoeH = Math.max(...placedFootwear.map((s) => s.visH));
    const maxAllowedBottomHem = SAFE_MAX_Y - maxShoeH - minShoeGap;

    if (bottomHemY > maxAllowedBottomHem) {
      const bottomTopY = primaryBottom.visCenterY - primaryBottom.visH / 2;
      const availableBottomH = Math.max(0.18, maxAllowedBottomHem - bottomTopY);
      const shrinkFactor = availableBottomH / primaryBottom.visH;
      if (shrinkFactor < 1) {
        scalePlacedVisibleGarment(primaryBottom, shrinkFactor, 'top');
        bottomHemY = primaryBottom.visCenterY + primaryBottom.visH / 2;
      }
    }

    for (const shoe of placedFootwear) {
      shoe.visCenterY = bottomHemY + minShoeGap + shoe.visH / 2;
    }
  }
  placedAll.push(...placedFootwear);

  // Phase 6: Peripheral bags and accessories kept outside the central garment column
  const placedBags = placeSlot('bag', primaryTop, primaryDress);
  const placedEyewear = placeSlot('eyewear', primaryTop, primaryDress);
  const placedWrist = placeSlot('wrist_accessory', primaryTop, primaryDress);
  const placedOther = placeSlot('other_accessory', primaryTop, primaryDress);

  const centralColumnGarments = placedAll.filter(
    (p) =>
      p.slot === 'top' ||
      p.slot === 'vest' ||
      p.slot === 'outerwear_short' ||
      p.slot === 'outerwear_mid' ||
      p.slot === 'outerwear_long' ||
      p.slot === 'dress' ||
      p.slot === 'bottom_full' ||
      p.slot === 'bottom_shorts' ||
      p.slot === 'bottom_skirt'
  );

  if (centralColumnGarments.length > 0) {
    const centralMinX = Math.min(...centralColumnGarments.map((p) => p.visCenterX - p.visW / 2));
    const centralMaxX = Math.max(...centralColumnGarments.map((p) => p.visCenterX + p.visW / 2));

    // Right lane boundary
    const rightMinX = Math.max(centralMaxX + 0.025, 0.7);
    const rightLaneWidth = Math.max(0.12, SAFE_MAX_X - rightMinX);
    for (const bag of placedBags) {
      if (bag.visW > rightLaneWidth) {
        scalePlacedVisibleGarment(bag, rightLaneWidth / bag.visW, 'center');
      }
      bag.visCenterX = clamp(
        rightMinX + rightLaneWidth / 2,
        rightMinX + bag.visW / 2,
        SAFE_MAX_X - bag.visW / 2
      );
    }

    // Left lane boundary & vertical non-overlap spacing
    const leftMaxX = Math.min(centralMinX - 0.025, 0.3);
    const leftLaneWidth = Math.max(0.12, leftMaxX - SAFE_MIN_X);
    const leftAccessories = [...placedEyewear, ...placedWrist, ...placedOther];
    leftAccessories.forEach((acc, idx) => {
      if (acc.visW > leftLaneWidth) {
        scalePlacedVisibleGarment(acc, leftLaneWidth / acc.visW, 'center');
      }
      acc.visCenterX = clamp(
        SAFE_MIN_X + leftLaneWidth / 2,
        SAFE_MIN_X + acc.visW / 2,
        leftMaxX - acc.visW / 2
      );
      if (leftAccessories.length > 1) {
        const bandTop = 0.18 + (idx * 0.56) / Math.max(1, leftAccessories.length - 1);
        acc.visCenterY = clamp(bandTop, SAFE_MIN_Y + acc.visH / 2, SAFE_MAX_Y - acc.visH / 2);
      }
    });
  }

  placedAll.push(...placedBags, ...placedEyewear, ...placedWrist, ...placedOther);

  // Phase 7: Balanced global centering & safe-margin fit
  const onlySideItems = placedAll.every(
    (p) =>
      p.slot === 'bag' ||
      p.slot === 'eyewear' ||
      p.slot === 'wrist_accessory' ||
      p.slot === 'other_accessory'
  );

  if (placedAll.length === 1 && onlySideItems) {
    const solo = placedAll[0];
    solo.visCenterX = 0.5;
    solo.visCenterY = 0.5;
  } else {
    const minVisY = Math.min(...placedAll.map((p) => p.visCenterY - p.visH / 2));
    const maxVisY = Math.max(...placedAll.map((p) => p.visCenterY + p.visH / 2));
    const spanY = maxVisY - minVisY;
    const safeSpanY = SAFE_MAX_Y - SAFE_MIN_Y;

    // Shrink composition uniformly around vertical midpoint if combined outfit exceeds safe height
    if (spanY > safeSpanY && spanY > 0) {
      const midY = (minVisY + maxVisY) / 2;
      const fitScale = safeSpanY / spanY;
      for (const p of placedAll) {
        p.visCenterX = 0.5 + (p.visCenterX - 0.5) * fitScale;
        p.visCenterY = midY + (p.visCenterY - midY) * fitScale;
        p.visW *= fitScale;
        p.visH *= fitScale;
      }
    }

    const updatedMinY = Math.min(...placedAll.map((p) => p.visCenterY - p.visH / 2));
    const updatedMaxY = Math.max(...placedAll.map((p) => p.visCenterY + p.visH / 2));
    const currentMidY = (updatedMinY + updatedMaxY) / 2;
    const desiredMidY = 0.5;
    const shiftY = clamp(
      desiredMidY - currentMidY,
      SAFE_MIN_Y - updatedMinY,
      SAFE_MAX_Y - updatedMaxY
    );

    if (Math.abs(shiftY) > 0.002) {
      for (const p of placedAll) {
        p.visCenterY += shiftY;
      }
    }
  }

  // Final guarantee: every visible garment stays strictly inside [SAFE_MIN, SAFE_MAX]
  for (const p of placedAll) {
    const halfW = p.visW / 2;
    const halfH = p.visH / 2;
    p.visCenterX = clamp(
      p.visCenterX,
      Math.min(0.5, SAFE_MIN_X + halfW),
      Math.max(0.5, SAFE_MAX_X - halfW)
    );
    p.visCenterY = clamp(
      p.visCenterY,
      Math.min(0.5, SAFE_MIN_Y + halfH),
      Math.max(0.5, SAFE_MAX_Y - halfH)
    );
  }

  const byId = new Map(placedAll.map((p) => [p.item.id, p]));
  return items
    .map((item) => byId.get(item.id))
    .filter((entry): entry is PlacedVisibleGarment => Boolean(entry))
    .map(visiblePlacementToTransform);
}

/**
 * Places a newly added garment into an existing saved outfit composition without
 * overwriting the saved transforms of existing garments.
 */
export function placeNewGarmentInOutfit(
  newItem: WardrobeItem,
  existingTransforms: GarmentTransform[],
  existingItemsById: Record<string, WardrobeItem | null | undefined>,
  metricsLookup?: GarmentMetricsLookup
): GarmentTransform {
  const existingWardrobeItems = existingTransforms
    .map((entry) => existingItemsById[entry.item_id])
    .filter((item): item is WardrobeItem => Boolean(item));

  const idealLayout = arrangeOutfitGarments([...existingWardrobeItems, newItem], metricsLookup);
  const candidate = idealLayout.find((t) => t.item_id === newItem.id);
  if (candidate) {
    return candidate;
  }

  const fallback = arrangeOutfitGarments([newItem], metricsLookup)[0];
  return (
    fallback ?? {
      item_id: newItem.id,
      position_x: 0.5,
      position_y: 0.5,
      width: 0.35,
      height: 0.35,
      rotation: 0,
      layer_order: 25,
    }
  );
}
