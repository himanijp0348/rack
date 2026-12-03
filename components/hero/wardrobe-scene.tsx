import Image from 'next/image';
import type { CSSProperties } from 'react';
import './wardrobe-scene.css';
import {
  WARDROBE_ITEMS,
  WARDROBE_RACK_ASSET,
  WARDROBE_SCENE_SIZE,
  type GarmentId,
  type PercentBox,
  type WardrobeItemConfig,
} from './wardrobe-config';

export interface WardrobeSceneProps {
  className?: string;
  /** Controls visibility of the physical rack layer for future transition stages. */
  showRack?: boolean;
  /** Optional garment id highlighted/selected for future interactive states. */
  selectedId?: GarmentId | null;
  /** Garments whose hanger layer is hidden independently in future animation stages. */
  hiddenHangerIds?: ReadonlyArray<GarmentId>;
  /** Garments hidden from the rack when transitioned into a digital card or grid. */
  hiddenGarmentIds?: ReadonlyArray<GarmentId>;
  items?: ReadonlyArray<WardrobeItemConfig>;
}

function toBoxStyle(box: PercentBox, zIndex?: number): CSSProperties {
  return {
    left: `${box.left}%`,
    top: `${box.top}%`,
    width: `${box.width}%`,
    height: `${box.height}%`,
    ...(zIndex !== undefined ? { zIndex } : {}),
  };
}

interface GroupStyleVars extends CSSProperties {
  '--rack-base-rotate': string;
  '--rack-sway-amp': string;
  '--rack-sway-duration': string;
  '--rack-sway-delay': string;
  '--rack-depth-scale': number;
}

interface WardrobeGarmentGroupProps {
  item: WardrobeItemConfig;
  isSelected: boolean;
  hideHanger: boolean;
  hideGarment: boolean;
}

function WardrobeGarmentGroup({
  item,
  isSelected,
  hideHanger,
  hideGarment,
}: WardrobeGarmentGroupProps) {
  const { layout } = item;
  const hangerZ = item.garmentInFrontOfHanger ? 1 : 2;
  const garmentZ = item.garmentInFrontOfHanger ? 2 : 1;

  const groupStyle: GroupStyleVars = {
    ...toBoxStyle(layout.groupBox, item.zIndex),
    transformOrigin: `${layout.pivotOrigin.x}% ${layout.pivotOrigin.y}%`,
    '--rack-base-rotate': `${item.baseRotationDeg}deg`,
    '--rack-sway-amp': `${item.sway.amplitudeDeg}deg`,
    '--rack-sway-duration': `${item.sway.durationSec}s`,
    '--rack-sway-delay': `${item.sway.delaySec}s`,
    '--rack-depth-scale': item.depthScale,
  };

  return (
    <div
      data-wardrobe-group={item.id}
      data-category={item.category}
      data-selected={isSelected ? 'true' : undefined}
      className="rack-garment-sway pointer-events-none absolute"
      style={groupStyle}
    >
      {!hideHanger && (
        <div
          data-wardrobe-hanger={item.id}
          className={`absolute ${item.hangerShadowClassName}`}
          style={toBoxStyle(layout.hangerBox, hangerZ)}
        >
          <Image
            src={item.hangerSrc}
            alt={item.hangerAlt}
            fill
            sizes="(max-width: 640px) 22vw, (max-width: 1024px) 18vw, 14vw"
            loading="eager"
            draggable={false}
            className="object-contain select-none"
          />
        </div>
      )}

      {!hideGarment && (
        <div
          data-wardrobe-garment={item.id}
          className={`absolute ${item.shadowClassName}`}
          style={toBoxStyle(layout.garmentBox, garmentZ)}
        >
          <Image
            src={item.garmentSrc}
            alt={item.garmentAlt}
            fill
            sizes="(max-width: 640px) 32vw, (max-width: 1024px) 25vw, 20vw"
            loading="eager"
            draggable={false}
            className="object-contain select-none"
          />
        </div>
      )}
    </div>
  );
}

/**
 * Proportional physical wardrobe composition.
 * Coordinates and hook pivot origins are calibrated against the 1156x968 rack
 * space so each hanger-and-garment group scales and sways from the top rail
 * without alignment drift.
 */
export function WardrobeScene({
  className = '',
  showRack = true,
  selectedId = null,
  hiddenHangerIds = [],
  hiddenGarmentIds = [],
  items = WARDROBE_ITEMS,
}: WardrobeSceneProps) {
  const hiddenHangers = new Set(hiddenHangerIds);
  const hiddenGarments = new Set(hiddenGarmentIds);

  return (
    <div
      data-wardrobe-scene=""
      role="img"
      aria-label="Freestanding chrome clothes rack holding a burgundy cable-knit sweater, ivory cotton shirt, blue straight-leg jeans, beige tailored blazer, black tailored trousers, and blue denim jacket"
      className={`relative w-full select-none ${className}`}
      style={{
        aspectRatio: `${WARDROBE_SCENE_SIZE.width} / ${WARDROBE_SCENE_SIZE.height}`,
      }}
    >
      {showRack && (
        <div
          data-wardrobe-rack=""
          className="pointer-events-none absolute inset-0 z-0 drop-shadow-[0_14px_20px_rgba(23,23,23,0.06)]"
        >
          <Image
            src={WARDROBE_RACK_ASSET.src}
            alt={WARDROBE_RACK_ASSET.alt}
            fill
            sizes="(max-width: 768px) 96vw, (max-width: 1280px) 75vw, 960px"
            preload
            draggable={false}
            className="object-contain select-none"
          />
        </div>
      )}

      {items.map((item) => (
        <WardrobeGarmentGroup
          key={item.id}
          item={item}
          isSelected={selectedId === item.id}
          hideHanger={hiddenHangers.has(item.id)}
          hideGarment={hiddenGarments.has(item.id)}
        />
      ))}
    </div>
  );
}
