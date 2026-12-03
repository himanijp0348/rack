export type GarmentId =
  | 'sweater'
  | 'shirt'
  | 'jeans'
  | 'blazer'
  | 'trousers'
  | 'jacket';

export type GarmentCategory = 'top' | 'bottom' | 'outerwear';
export type HangerKind = 'regular' | 'trousers';

export interface Dimensions {
  readonly width: number;
  readonly height: number;
}

export interface PercentBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface PivotOrigin {
  /** Horizontal transform-origin in % relative to the group box. */
  readonly x: number;
  /** Vertical transform-origin in % relative to the group box. */
  readonly y: number;
}

export interface SwaySpec {
  readonly amplitudeDeg: number;
  readonly durationSec: number;
  readonly delaySec: number;
}

export interface WardrobeItemSpec {
  readonly id: GarmentId;
  readonly label: string;
  readonly category: GarmentCategory;
  readonly color: string;
  readonly hangerKind: HangerKind;
  readonly hangerSrc: string;
  readonly hangerAlt: string;
  readonly hangerIntrinsic: Dimensions;
  readonly garmentSrc: string;
  readonly garmentAlt: string;
  readonly garmentIntrinsic: Dimensions;
  /** Horizontal center on the 1156x968 reference canvas. */
  readonly centerX: number;
  /** Hanger width in 1156x968 reference units. */
  readonly hangerWidth: number;
  /** Hanger top Y in 1156x968 reference units (rail spans y=6..22). */
  readonly hangerTopY: number;
  /** Garment width in 1156x968 reference units. */
  readonly garmentWidth: number;
  /** Garment top Y in 1156x968 reference units. */
  readonly garmentTopY: number;
  /** Stacking order across the six garments on the rack. */
  readonly zIndex: number;
  /** True for tops/jackets draped over the hanger; false when trouser clips grip the front waistband. */
  readonly garmentInFrontOfHanger: boolean;
  /** Subtle natural resting tilt (degrees) around the hanger hook pivot. */
  readonly baseRotationDeg: number;
  /** Subtle perspective scale around the hanger hook pivot for front-to-back depth. */
  readonly depthScale: number;
  /** Asynchronous micro-sway parameters mimicking settling fabric. */
  readonly sway: SwaySpec;
  /** Subtle contact/depth shadow class for the hanger layer. */
  readonly hangerShadowClassName: string;
  /** Subtle contact/depth shadow class for the garment layer. */
  readonly shadowClassName: string;
}

export interface WardrobeItemLayout {
  readonly groupBox: PercentBox;
  readonly hangerBox: PercentBox;
  readonly garmentBox: PercentBox;
  readonly pivotOrigin: PivotOrigin;
}

export interface WardrobeItemConfig extends WardrobeItemSpec {
  readonly layout: WardrobeItemLayout;
}

export const WARDROBE_SCENE_SIZE: Dimensions = {
  width: 1156,
  height: 968,
};

export const WARDROBE_RACK_ASSET = {
  src: '/hero/optimized/rack-empty.webp',
  alt: 'Minimal brushed chrome freestanding clothes rack',
  intrinsic: WARDROBE_SCENE_SIZE,
} as const;

/**
 * Inner top apex of the hanger hook (where the hook rests on the upper rail)
 * measured in intrinsic pixels of each 700px-wide hanger asset.
 */
const HANGER_HOOK_APEX = {
  x: 341,
  y: 10,
} as const;

const HANGER_ASSETS: Record<
  HangerKind,
  { src: string; alt: string; intrinsic: Dimensions }
> = {
  regular: {
    src: '/hero/optimized/hanger-regular.webp',
    alt: 'Brushed chrome clothes hanger',
    intrinsic: { width: 700, height: 364 },
  },
  trousers: {
    src: '/hero/optimized/hanger-trousers.webp',
    alt: 'Brushed chrome trouser clip hanger',
    intrinsic: { width: 700, height: 343 },
  },
};

function toPercentBox(
  left: number,
  top: number,
  width: number,
  height: number,
  containerWidth: number,
  containerHeight: number
): PercentBox {
  return {
    left: (left / containerWidth) * 100,
    top: (top / containerHeight) * 100,
    width: (width / containerWidth) * 100,
    height: (height / containerHeight) * 100,
  };
}

function computeItemLayout(spec: WardrobeItemSpec): WardrobeItemLayout {
  const hangerScale = spec.hangerWidth / spec.hangerIntrinsic.width;
  const hangerHeight = spec.hangerIntrinsic.height * hangerScale;
  const hangerLeft = spec.centerX - spec.hangerWidth / 2;
  const hangerTop = spec.hangerTopY;

  const garmentScale = spec.garmentWidth / spec.garmentIntrinsic.width;
  const garmentHeight = spec.garmentIntrinsic.height * garmentScale;
  const garmentLeft = spec.centerX - spec.garmentWidth / 2;
  const garmentTop = spec.garmentTopY;

  const groupLeft = Math.min(hangerLeft, garmentLeft);
  const groupTop = Math.min(hangerTop, garmentTop);
  const groupRight = Math.max(
    hangerLeft + spec.hangerWidth,
    garmentLeft + spec.garmentWidth
  );
  const groupBottom = Math.max(
    hangerTop + hangerHeight,
    garmentTop + garmentHeight
  );
  const groupWidth = groupRight - groupLeft;
  const groupHeight = groupBottom - groupTop;

  const pivotSceneX = hangerLeft + HANGER_HOOK_APEX.x * hangerScale;
  const pivotSceneY = hangerTop + HANGER_HOOK_APEX.y * hangerScale;

  return {
    groupBox: toPercentBox(
      groupLeft,
      groupTop,
      groupWidth,
      groupHeight,
      WARDROBE_SCENE_SIZE.width,
      WARDROBE_SCENE_SIZE.height
    ),
    hangerBox: toPercentBox(
      hangerLeft - groupLeft,
      hangerTop - groupTop,
      spec.hangerWidth,
      hangerHeight,
      groupWidth,
      groupHeight
    ),
    garmentBox: toPercentBox(
      garmentLeft - groupLeft,
      garmentTop - groupTop,
      spec.garmentWidth,
      garmentHeight,
      groupWidth,
      groupHeight
    ),
    pivotOrigin: {
      x: ((pivotSceneX - groupLeft) / groupWidth) * 100,
      y: ((pivotSceneY - groupTop) / groupHeight) * 100,
    },
  };
}

const RAW_WARDROBE_ITEMS: ReadonlyArray<WardrobeItemSpec> = [
  {
    id: 'sweater',
    label: 'Cable-Knit Sweater',
    category: 'top',
    color: 'Burgundy',
    hangerKind: 'regular',
    hangerSrc: HANGER_ASSETS.regular.src,
    hangerAlt: HANGER_ASSETS.regular.alt,
    hangerIntrinsic: HANGER_ASSETS.regular.intrinsic,
    garmentSrc: '/hero/optimized/sweater.webp',
    garmentAlt: 'Burgundy cable-knit crewneck sweater',
    garmentIntrinsic: { width: 724, height: 1000 },
    centerX: 174,
    hangerWidth: 192,
    hangerTopY: 7,
    garmentWidth: 278,
    garmentTopY: 36,
    zIndex: 22,
    garmentInFrontOfHanger: true,
    baseRotationDeg: -1.8,
    depthScale: 0.988,
    sway: { amplitudeDeg: 0.36, durationSec: 7.4, delaySec: -1.8 },
    hangerShadowClassName: 'drop-shadow-[0_2px_4px_rgba(23,23,23,0.07)]',
    shadowClassName: 'drop-shadow-[2px_7px_12px_rgba(23,23,23,0.08)]',
  },
  {
    id: 'shirt',
    label: 'Cotton Button Shirt',
    category: 'top',
    color: 'Ivory',
    hangerKind: 'regular',
    hangerSrc: HANGER_ASSETS.regular.src,
    hangerAlt: HANGER_ASSETS.regular.alt,
    hangerIntrinsic: HANGER_ASSETS.regular.intrinsic,
    garmentSrc: '/hero/optimized/shirt.webp',
    garmentAlt: 'Ivory cotton button-down shirt',
    garmentIntrinsic: { width: 750, height: 1000 },
    centerX: 328,
    hangerWidth: 186,
    hangerTopY: 7,
    garmentWidth: 288,
    garmentTopY: 46,
    zIndex: 28,
    garmentInFrontOfHanger: true,
    baseRotationDeg: 1.5,
    depthScale: 1.005,
    sway: { amplitudeDeg: 0.42, durationSec: 8.6, delaySec: -5.2 },
    hangerShadowClassName: 'drop-shadow-[0_2px_4px_rgba(23,23,23,0.08)]',
    shadowClassName: 'drop-shadow-[-3px_9px_14px_rgba(23,23,23,0.09)]',
  },
  {
    id: 'jeans',
    label: 'Straight-Leg Jeans',
    category: 'bottom',
    color: 'Blue',
    hangerKind: 'trousers',
    hangerSrc: HANGER_ASSETS.trousers.src,
    hangerAlt: HANGER_ASSETS.trousers.alt,
    hangerIntrinsic: HANGER_ASSETS.trousers.intrinsic,
    garmentSrc: '/hero/optimized/jeans.webp',
    garmentAlt: 'Blue straight-leg denim jeans',
    garmentIntrinsic: { width: 502, height: 1100 },
    centerX: 496,
    hangerWidth: 222,
    hangerTopY: 7,
    garmentWidth: 262,
    garmentTopY: 95,
    zIndex: 31,
    garmentInFrontOfHanger: false,
    baseRotationDeg: -1.2,
    depthScale: 0.995,
    sway: { amplitudeDeg: 0.28, durationSec: 9.3, delaySec: -3.1 },
    hangerShadowClassName: 'drop-shadow-[0_3px_4px_rgba(23,23,23,0.18)]',
    shadowClassName: 'drop-shadow-[-3px_10px_15px_rgba(23,23,23,0.10)]',
  },
  {
    id: 'blazer',
    label: 'Tailored Blazer',
    category: 'outerwear',
    color: 'Beige',
    hangerKind: 'regular',
    hangerSrc: HANGER_ASSETS.regular.src,
    hangerAlt: HANGER_ASSETS.regular.alt,
    hangerIntrinsic: HANGER_ASSETS.regular.intrinsic,
    garmentSrc: '/hero/optimized/blazer.webp',
    garmentAlt: 'Beige tailored wool blazer',
    garmentIntrinsic: { width: 792, height: 1100 },
    centerX: 656,
    hangerWidth: 202,
    hangerTopY: 7,
    garmentWidth: 308,
    garmentTopY: 50,
    zIndex: 36,
    garmentInFrontOfHanger: true,
    baseRotationDeg: 1.9,
    depthScale: 1.018,
    sway: { amplitudeDeg: 0.34, durationSec: 8.1, delaySec: -6.4 },
    hangerShadowClassName: 'drop-shadow-[0_3px_5px_rgba(23,23,23,0.10)]',
    shadowClassName: 'drop-shadow-[0_12px_18px_rgba(23,23,23,0.12)]',
  },
  {
    id: 'trousers',
    label: 'Tailored Trousers',
    category: 'bottom',
    color: 'Black',
    hangerKind: 'trousers',
    hangerSrc: HANGER_ASSETS.trousers.src,
    hangerAlt: HANGER_ASSETS.trousers.alt,
    hangerIntrinsic: HANGER_ASSETS.trousers.intrinsic,
    garmentSrc: '/hero/optimized/trousers.webp',
    garmentAlt: 'Black tailored pleated trousers',
    garmentIntrinsic: { width: 470, height: 1100 },
    centerX: 842,
    hangerWidth: 234,
    hangerTopY: 7,
    garmentWidth: 256,
    garmentTopY: 95,
    zIndex: 32,
    garmentInFrontOfHanger: false,
    baseRotationDeg: -2.2,
    depthScale: 0.996,
    sway: { amplitudeDeg: 0.30, durationSec: 9.8, delaySec: -2.4 },
    hangerShadowClassName: 'drop-shadow-[0_3px_4px_rgba(23,23,23,0.20)]',
    shadowClassName: 'drop-shadow-[3px_10px_15px_rgba(23,23,23,0.10)]',
  },
  {
    id: 'jacket',
    label: 'Denim Jacket',
    category: 'outerwear',
    color: 'Blue',
    hangerKind: 'regular',
    hangerSrc: HANGER_ASSETS.regular.src,
    hangerAlt: HANGER_ASSETS.regular.alt,
    hangerIntrinsic: HANGER_ASSETS.regular.intrinsic,
    garmentSrc: '/hero/optimized/jacket.webp',
    garmentAlt: 'Blue classic denim trucker jacket',
    garmentIntrinsic: { width: 882, height: 1050 },
    centerX: 986,
    hangerWidth: 196,
    hangerTopY: 7,
    garmentWidth: 304,
    garmentTopY: 50,
    zIndex: 26,
    garmentInFrontOfHanger: true,
    baseRotationDeg: 1.4,
    depthScale: 0.99,
    sway: { amplitudeDeg: 0.38, durationSec: 7.1, delaySec: -4.7 },
    hangerShadowClassName: 'drop-shadow-[0_2px_4px_rgba(23,23,23,0.08)]',
    shadowClassName: 'drop-shadow-[-2px_8px_13px_rgba(23,23,23,0.08)]',
  },
];

export const WARDROBE_ITEMS: ReadonlyArray<WardrobeItemConfig> =
  RAW_WARDROBE_ITEMS.map((item) => ({
    ...item,
    layout: computeItemLayout(item),
  }));
