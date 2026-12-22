'use client';

import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { OUTFIT_STAGE_ASPECT_RATIO } from '@/lib/constants/outfits';
import {
  FULL_FRAME_BOUNDS,
  isMaskPointOpaque,
  type GarmentImageMetrics,
  type NormalizedVisibleBounds,
} from '@/lib/outfits/image-bounds';
import type { OutfitCompositionItem } from '@/types/clothing';

export type PreviewMetricsLookup = Record<string, GarmentImageMetrics | number>;

export type ResizeCorner = 'nw' | 'ne' | 'sw' | 'se';

export interface GarmentBoxResizePayload {
  position_x: number;
  position_y: number;
  width: number;
  height: number;
}

interface OutfitPreviewProps {
  items: OutfitCompositionItem[];
  signedUrlMap: Record<string, string>;
  className?: string;
  emptyTitle?: string;
  emptySubtitle?: string;
  compactEmpty?: boolean;
  eagerImages?: boolean;
  onImageRatioMeasured?: (itemId: string, aspectRatio: number) => void;
  onImageError?: (storagePath: string, failedUrl: string) => void;
  interactive?: boolean;
  selectedItemId?: string | null;
  metricsLookup?: PreviewMetricsLookup;
  onSelectItem?: (itemId: string | null) => void;
  onMoveItem?: (itemId: string, positionX: number, positionY: number) => void;
  onResizeItem?: (itemId: string, nextBox: GarmentBoxResizePayload) => void;
  onRotateItem?: (itemId: string, rotationDeg: number) => void;
}

type InteractionSession =
  | {
      mode: 'move';
      pointerId: number;
      itemId: string;
      startClientX: number;
      startClientY: number;
      startPosX: number;
      startPosY: number;
      hasMoved: boolean;
    }
  | {
      mode: 'resize';
      pointerId: number;
      itemId: string;
      corner: ResizeCorner;
      startPosX: number;
      startPosY: number;
      startW: number;
      startH: number;
      rotationDeg: number;
      visRectLeft: number;
      visRectTop: number;
      visRectW: number;
      visRectH: number;
      anchorStageIsoX: number;
      anchorStageIsoY: number;
      oppLocalX: number;
      oppLocalY: number;
      signX: number;
      signY: number;
    }
  | {
      mode: 'rotate';
      pointerId: number;
      itemId: string;
      posX: number;
      posY: number;
      lastPointerAngleDeg: number;
      unwrappedRotationDeg: number;
    };

const DRAG_ACTIVATION_THRESHOLD_PX = 4;

function roundCoord(value: number, decimals = 5): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Normalizes any rotation angle into [-180, 180], strictly satisfying the
 * database constraint [-360, 360].
 */
function normalizeRotationDeg(deg: number): number {
  let wrapped = (((deg + 180) % 360) + 360) % 360 - 180;
  if (Math.abs(wrapped + 180) < 0.05 && deg > 0) {
    wrapped = 180;
  }
  if (Object.is(wrapped, -0) || Math.abs(wrapped) < 0.05) {
    wrapped = 0;
  }
  return Math.round(wrapped * 10) / 10;
}

function resolveMetricEntry(
  entry: OutfitCompositionItem,
  metricsLookup?: PreviewMetricsLookup
): GarmentImageMetrics | null {
  if (!metricsLookup) return null;
  const raw =
    metricsLookup[entry.item_id] ??
    (entry.item?.image_url ? metricsLookup[entry.item.image_url] : undefined);

  if (!raw) return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0
      ? { aspectRatio: raw, visibleBounds: FULL_FRAME_BOUNDS }
      : null;
  }
  return raw;
}

/**
 * Converts a normalized [0, 1] stage point into normalized [0, 1] local box
 * coordinates accounting for box aspect ratio and clockwise rotation.
 */
function stagePointToBoxLocal(
  stageX: number,
  stageY: number,
  entry: OutfitCompositionItem
): { localX: number; localY: number } {
  const dx = stageX - entry.position_x;
  const dy = stageY - entry.position_y;

  // Convert to isotropic stage-height coordinates before inverse rotation
  const ux = dx * OUTFIT_STAGE_ASPECT_RATIO;
  const uy = dy;

  const rad = (-entry.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const rx = ux * cos - uy * sin;
  const ry = ux * sin + uy * cos;

  const localX = rx / OUTFIT_STAGE_ASPECT_RATIO / entry.width + 0.5;
  const localY = ry / entry.height + 0.5;

  return { localX, localY };
}

/**
 * Computes the sub-rectangle occupied by the rendered object-contain image
 * inside a garment's normalized bounding box.
 */
function getContainSubRect(
  entry: OutfitCompositionItem,
  metric: GarmentImageMetrics | null
): { left: number; top: number; width: number; height: number } {
  const boxAspect = (entry.width * OUTFIT_STAGE_ASPECT_RATIO) / entry.height;
  const imgAspect = metric?.aspectRatio ?? boxAspect;

  if (!Number.isFinite(boxAspect) || boxAspect <= 0 || Math.abs(imgAspect - boxAspect) <= 0.01) {
    return { left: 0, top: 0, width: 1, height: 1 };
  }

  if (imgAspect > boxAspect) {
    const subH = boxAspect / imgAspect;
    return { left: 0, top: (1 - subH) / 2, width: 1, height: subH };
  }

  const subW = imgAspect / boxAspect;
  return { left: (1 - subW) / 2, top: 0, width: subW, height: 1 };
}

function getVisibleSubRectInBox(
  entry: OutfitCompositionItem,
  metric: GarmentImageMetrics | null
): { left: number; top: number; width: number; height: number; bounds: NormalizedVisibleBounds } {
  const contain = getContainSubRect(entry, metric);
  const vb = metric?.visibleBounds ?? FULL_FRAME_BOUNDS;

  return {
    left: contain.left + vb.minX * contain.width,
    top: contain.top + vb.minY * contain.height,
    width: vb.width * contain.width,
    height: vb.height * contain.height,
    bounds: vb,
  };
}

function hitTestGarments(
  stageX: number,
  stageY: number,
  sortedItems: OutfitCompositionItem[],
  signedUrlMap: Record<string, string>,
  failedUrls: Record<string, boolean>,
  metricsLookup: PreviewMetricsLookup | undefined,
  selectedItemId: string | null | undefined
): OutfitCompositionItem | null {
  // Pass 1: Top-down pixel-accurate check (respects transparent cutouts & overlap)
  for (let i = sortedItems.length - 1; i >= 0; i -= 1) {
    const entry = sortedItems[i];
    const { localX, localY } = stagePointToBoxLocal(stageX, stageY, entry);
    if (localX < 0 || localX > 1 || localY < 0 || localY > 1) continue;

    const imagePath = entry.item?.image_url ?? '';
    const imageUrl = imagePath ? signedUrlMap[imagePath] ?? '' : '';
    const isBroken = !imageUrl || Boolean(failedUrls[imageUrl]);
    if (isBroken) {
      return entry;
    }

    const metric = resolveMetricEntry(entry, metricsLookup);
    const contain = getContainSubRect(entry, metric);
    const imgU = (localX - contain.left) / contain.width;
    const imgV = (localY - contain.top) / contain.height;

    if (imgU < 0 || imgU > 1 || imgV < 0 || imgV > 1) continue;

    if (metric?.alphaMask) {
      if (isMaskPointOpaque(metric.alphaMask, imgU, imgV, 2)) {
        return entry;
      }
      continue;
    }

    // Fallback before alpha mask finishes measuring: use bounding box
    return entry;
  }

  // Pass 2: If already selected, allow grabbing inside the selected frame even on fine cutouts
  if (selectedItemId) {
    const selectedEntry = sortedItems.find((entry) => entry.item_id === selectedItemId);
    if (selectedEntry) {
      const { localX, localY } = stagePointToBoxLocal(stageX, stageY, selectedEntry);
      const metric = resolveMetricEntry(selectedEntry, metricsLookup);
      const visRect = getVisibleSubRectInBox(selectedEntry, metric);
      if (
        localX >= visRect.left &&
        localX <= visRect.left + visRect.width &&
        localY >= visRect.top &&
        localY <= visRect.top + visRect.height
      ) {
        return selectedEntry;
      }
    }
  }

  return null;
}

/**
 * Reusable 3:4 portrait invisible-mannequin outfit preview shared across
 * the Outfits gallery cards and Outfit Builder workspace.
 *
 * Uses pure React + CSS percentage positioning matching the normalized
 * [0, 1] center-anchored coordinate system.
 */
export function OutfitPreview({
  items,
  signedUrlMap,
  className = '',
  emptyTitle = 'No garments yet',
  emptySubtitle = 'Pieces in this outfit were removed from your wardrobe.',
  compactEmpty = false,
  eagerImages = true,
  onImageRatioMeasured,
  onImageError,
  interactive = false,
  selectedItemId = null,
  metricsLookup,
  onSelectItem,
  onMoveItem,
  onResizeItem,
  onRotateItem,
}: OutfitPreviewProps) {
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const [activeInteractionMode, setActiveInteractionMode] = useState<
    'move' | 'resize' | 'rotate' | null
  >(null);
  const [liveRotationAngle, setLiveRotationAngle] = useState<number | null>(null);
  const [isHoveringGarment, setIsHoveringGarment] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const sessionRef = useRef<InteractionSession | null>(null);

  const sortedItems = [...items].sort((a, b) => a.layer_order - b.layer_order);
  const selectedEntry =
    interactive && selectedItemId
      ? sortedItems.find((entry) => entry.item_id === selectedItemId) ?? null
      : null;

  const getStageNormalizedPoint = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      stageX: (clientX - rect.left) / rect.width,
      stageY: (clientY - rect.top) / rect.height,
      rect,
    };
  };

  const captureStagePointer = (pointerId: number) => {
    const stageEl = stageRef.current;
    if (!stageEl) return;
    try {
      stageEl.setPointerCapture(pointerId);
    } catch {
      // Ignore synthetic events where pointer capture is unavailable
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    const coords = getStageNormalizedPoint(event.clientX, event.clientY);
    if (!coords) return;

    const hit = hitTestGarments(
      coords.stageX,
      coords.stageY,
      sortedItems,
      signedUrlMap,
      failedUrls,
      metricsLookup,
      selectedItemId
    );

    if (!hit) {
      onSelectItem?.(null);
      return;
    }

    if (hit.item_id !== selectedItemId) {
      onSelectItem?.(hit.item_id);
    }

    sessionRef.current = {
      mode: 'move',
      pointerId: event.pointerId,
      itemId: hit.item_id,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startPosX: hit.position_x,
      startPosY: hit.position_y,
      hasMoved: false,
    };

    captureStagePointer(event.pointerId);
  };

  const handleResizeHandlePointerDown = (
    corner: ResizeCorner,
    event: ReactPointerEvent<HTMLButtonElement>
  ) => {
    if (!interactive || !selectedEntry || !onResizeItem) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    event.stopPropagation();

    const visRect = getVisibleSubRectInBox(
      selectedEntry,
      resolveMetricEntry(selectedEntry, metricsLookup)
    );

    const isLeft = corner === 'nw' || corner === 'sw';
    const isTop = corner === 'nw' || corner === 'ne';

    const oppLocalX = (isLeft ? visRect.left + visRect.width : visRect.left) - 0.5;
    const oppLocalY = (isTop ? visRect.top + visRect.height : visRect.top) - 0.5;

    const rad = (selectedEntry.rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    const oppIsoDx = oppLocalX * (selectedEntry.width * OUTFIT_STAGE_ASPECT_RATIO);
    const oppIsoDy = oppLocalY * selectedEntry.height;

    const anchorStageIsoX =
      selectedEntry.position_x * OUTFIT_STAGE_ASPECT_RATIO + (oppIsoDx * cos - oppIsoDy * sin);
    const anchorStageIsoY = selectedEntry.position_y + (oppIsoDx * sin + oppIsoDy * cos);

    sessionRef.current = {
      mode: 'resize',
      pointerId: event.pointerId,
      itemId: selectedEntry.item_id,
      corner,
      startPosX: selectedEntry.position_x,
      startPosY: selectedEntry.position_y,
      startW: selectedEntry.width,
      startH: selectedEntry.height,
      rotationDeg: selectedEntry.rotation,
      visRectLeft: visRect.left,
      visRectTop: visRect.top,
      visRectW: visRect.width,
      visRectH: visRect.height,
      anchorStageIsoX,
      anchorStageIsoY,
      oppLocalX,
      oppLocalY,
      signX: isLeft ? -1 : 1,
      signY: isTop ? -1 : 1,
    };

    setActiveInteractionMode('resize');
    captureStagePointer(event.pointerId);
  };

  const handleRotateHandlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!interactive || !selectedEntry || !onRotateItem) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;

    event.stopPropagation();

    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const centerClientX = rect.left + selectedEntry.position_x * rect.width;
    const centerClientY = rect.top + selectedEntry.position_y * rect.height;
    const startPointerAngleDeg =
      (Math.atan2(event.clientY - centerClientY, event.clientX - centerClientX) * 180) / Math.PI;

    sessionRef.current = {
      mode: 'rotate',
      pointerId: event.pointerId,
      itemId: selectedEntry.item_id,
      posX: selectedEntry.position_x,
      posY: selectedEntry.position_y,
      lastPointerAngleDeg: startPointerAngleDeg,
      unwrappedRotationDeg: selectedEntry.rotation,
    };

    setActiveInteractionMode('rotate');
    setLiveRotationAngle(normalizeRotationDeg(selectedEntry.rotation));
    captureStagePointer(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!interactive) return;

    const session = sessionRef.current;
    if (!session || session.pointerId !== event.pointerId) {
      if (event.pointerType === 'mouse' && sortedItems.length > 0) {
        const coords = getStageNormalizedPoint(event.clientX, event.clientY);
        const hovered = coords
          ? Boolean(
              hitTestGarments(
                coords.stageX,
                coords.stageY,
                sortedItems,
                signedUrlMap,
                failedUrls,
                metricsLookup,
                selectedItemId
              )
            )
          : false;
        if (hovered !== isHoveringGarment) {
          setIsHoveringGarment(hovered);
        }
      }
      return;
    }

    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    if (session.mode === 'move') {
      const dxPx = event.clientX - session.startClientX;
      const dyPx = event.clientY - session.startClientY;

      if (!session.hasMoved) {
        if (Math.hypot(dxPx, dyPx) < DRAG_ACTIVATION_THRESHOLD_PX) {
          return;
        }
        session.hasMoved = true;
        setActiveInteractionMode('move');
      }

      const activeEntry = sortedItems.find((entry) => entry.item_id === session.itemId);
      if (!activeEntry) return;

      const rawNextX = session.startPosX + dxPx / rect.width;
      const rawNextY = session.startPosY + dyPx / rect.height;

      // Keep the garment's visible center comfortably inside [4%, 96%] of the stage
      // while strictly honoring DB numeric check limits [-0.45, 1.45]
      const metric = resolveMetricEntry(activeEntry, metricsLookup);
      const vb = metric?.visibleBounds ?? FULL_FRAME_BOUNDS;
      const visOffsetX = (vb.centerX - 0.5) * activeEntry.width;
      const visOffsetY = (vb.centerY - 0.5) * activeEntry.height;

      const visCenterX = clamp(rawNextX + visOffsetX, 0.04, 0.96);
      const visCenterY = clamp(rawNextY + visOffsetY, 0.04, 0.96);

      const clampedX = roundCoord(clamp(visCenterX - visOffsetX, -0.45, 1.45));
      const clampedY = roundCoord(clamp(visCenterY - visOffsetY, -0.45, 1.45));

      onMoveItem?.(session.itemId, clampedX, clampedY);
      return;
    }

    if (session.mode === 'resize') {
      const stageX = (event.clientX - rect.left) / rect.width;
      const stageY = (event.clientY - rect.top) / rect.height;

      const ptrIsoX = stageX * OUTFIT_STAGE_ASPECT_RATIO;
      const ptrIsoY = stageY;

      const vx = ptrIsoX - session.anchorStageIsoX;
      const vy = ptrIsoY - session.anchorStageIsoY;

      const rad = (session.rotationDeg * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);

      // Rotate pointer vector from opposite anchor back into garment's local axis
      const localPx = vx * cos + vy * sin;
      const localPy = -vx * sin + vy * cos;

      const projX = localPx * session.signX;
      const projY = localPy * session.signY;

      const visW_iso = session.startW * session.visRectW * OUTFIT_STAGE_ASPECT_RATIO;
      const visH_iso = session.startH * session.visRectH;
      const diagLenSq = visW_iso * visW_iso + visH_iso * visH_iso;
      if (diagLenSq <= 0) return;

      const rawScale = (projX * visW_iso + projY * visH_iso) / diagLenSq;

      const minVisScale = Math.max(
        0.06 / (session.startW * session.visRectW),
        0.05 / (session.startH * session.visRectH)
      );
      const maxScale = Math.min(
        1.85 / session.startW,
        1.85 / session.startH,
        1.15 / (session.startW * session.visRectW),
        1.15 / (session.startH * session.visRectH)
      );
      const safeMinScale = Math.min(minVisScale, maxScale);
      const scale = clamp(rawScale, safeMinScale, maxScale);

      const newW = roundCoord(clamp(session.startW * scale, 0.04, 1.85));
      const newH = roundCoord(clamp(session.startH * scale, 0.04, 1.85));

      const newOppIsoDx = session.oppLocalX * (newW * OUTFIT_STAGE_ASPECT_RATIO);
      const newOppIsoDy = session.oppLocalY * newH;

      const newPosIsoX = session.anchorStageIsoX - (newOppIsoDx * cos - newOppIsoDy * sin);
      const newPosIsoY = session.anchorStageIsoY - (newOppIsoDx * sin + newOppIsoDy * cos);

      const newPosX = roundCoord(clamp(newPosIsoX / OUTFIT_STAGE_ASPECT_RATIO, -0.45, 1.45));
      const newPosY = roundCoord(clamp(newPosIsoY, -0.45, 1.45));

      onResizeItem?.(session.itemId, {
        position_x: newPosX,
        position_y: newPosY,
        width: newW,
        height: newH,
      });
      return;
    }

    if (session.mode === 'rotate') {
      const centerClientX = rect.left + session.posX * rect.width;
      const centerClientY = rect.top + session.posY * rect.height;

      const currentAngleDeg =
        (Math.atan2(event.clientY - centerClientY, event.clientX - centerClientX) * 180) /
        Math.PI;

      let delta = currentAngleDeg - session.lastPointerAngleDeg;
      while (delta > 180) delta -= 360;
      while (delta <= -180) delta += 360;

      session.lastPointerAngleDeg = currentAngleDeg;
      session.unwrappedRotationDeg += delta;

      const normalized = normalizeRotationDeg(session.unwrappedRotationDeg);
      setLiveRotationAngle(normalized);
      onRotateItem?.(session.itemId, normalized);
    }
  };

  const endInteractionSession = (event: ReactPointerEvent<HTMLDivElement>) => {
    const session = sessionRef.current;
    if (!session || session.pointerId !== event.pointerId) return;

    sessionRef.current = null;
    setActiveInteractionMode(null);
    setLiveRotationAngle(null);

    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore if capture was already released by browser
    }
  };

  const selectedVisibleRect = selectedEntry
    ? getVisibleSubRectInBox(selectedEntry, resolveMetricEntry(selectedEntry, metricsLookup))
    : null;

  const rotateHandleInsideTop =
    selectedEntry &&
    selectedVisibleRect &&
    selectedEntry.position_y + (selectedVisibleRect.top - 0.5) * selectedEntry.height < 0.065 &&
    Math.abs(selectedEntry.rotation) < 35;

  return (
    <div
      ref={stageRef}
      onPointerDown={interactive ? handlePointerDown : undefined}
      onPointerMove={interactive ? handlePointerMove : undefined}
      onPointerUp={interactive ? endInteractionSession : undefined}
      onPointerCancel={interactive ? endInteractionSession : undefined}
      onPointerLeave={
        interactive
          ? () => {
              if (!sessionRef.current && isHoveringGarment) {
                setIsHoveringGarment(false);
              }
            }
          : undefined
      }
      style={interactive ? { touchAction: 'none' } : undefined}
      className={[
        'relative aspect-[3/4] w-full overflow-hidden bg-[#F4F1EC]',
        interactive && activeInteractionMode === 'move'
          ? 'cursor-grabbing'
          : interactive && activeInteractionMode === 'rotate'
            ? 'cursor-grabbing'
            : interactive && isHoveringGarment
              ? 'cursor-grab'
              : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {sortedItems.length === 0 ? (
        <div className="flex h-full w-full flex-col items-center justify-center px-5 text-center">
          <svg
            className={compactEmpty ? 'h-6 w-6 text-rack-muted/70' : 'h-8 w-8 text-rack-muted/65'}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.4}
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 6.5a2 2 0 1 0-1.9-2.6M12 6.5v2.2M12 8.7 3.4 14.7c-.6.4-.3 1.3.4 1.3h16.4c.7 0 1-.9.4-1.3L12 8.7Z"
            />
          </svg>
          <p
            className={
              compactEmpty
                ? 'mt-2 text-xs font-medium text-rack-text/80'
                : 'mt-3 text-sm font-medium text-rack-text'
            }
          >
            {emptyTitle}
          </p>
          {emptySubtitle && (
            <p
              className={
                compactEmpty
                  ? 'mt-1 max-w-[200px] text-[11px] leading-relaxed text-rack-muted'
                  : 'mt-1 max-w-[240px] text-xs leading-relaxed text-rack-muted'
              }
            >
              {emptySubtitle}
            </p>
          )}
        </div>
      ) : (
        <div className="relative h-full w-full">
          {sortedItems.map((entry) => {
            const wardrobeItem = entry.item;
            const imagePath = wardrobeItem?.image_url ?? '';
            const imageUrl = imagePath ? signedUrlMap[imagePath] ?? '' : '';
            const isBroken = !imageUrl || Boolean(failedUrls[imageUrl]);
            const itemName = wardrobeItem?.item_name ?? 'Wardrobe item';
            const metric = resolveMetricEntry(entry, metricsLookup);
            const isOpaquePhoto = metric !== null && metric.hasTransparency === false;
            const hasWhiteStudioBg = metric?.hasWhiteStudioBg === true;

            const imgClassName = hasWhiteStudioBg
              ? 'h-full w-full select-none object-contain mix-blend-multiply'
              : isOpaquePhoto
                ? 'h-full w-full select-none rounded-md object-contain'
                : 'h-full w-full select-none object-contain';

            return (
              <div
                key={entry.item_id}
                className="pointer-events-none absolute flex items-center justify-center"
                style={{
                  left: `${entry.position_x * 100}%`,
                  top: `${entry.position_y * 100}%`,
                  width: `${entry.width * 100}%`,
                  height: `${entry.height * 100}%`,
                  transform: `translate(-50%, -50%) rotate(${entry.rotation}deg)`,
                  zIndex: entry.layer_order,
                }}
              >
                {isBroken ? (
                  <div className="flex h-full w-full items-center justify-center rounded-md border border-dashed border-rack-border/90 bg-rack-surface/75 px-1.5 text-center">
                    <span className="line-clamp-2 text-[10px] text-rack-muted">
                      {itemName}
                    </span>
                  </div>
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={imageUrl}
                    alt={itemName}
                    draggable={false}
                    decoding="async"
                    loading={eagerImages || interactive ? undefined : 'lazy'}
                    onLoad={(event) => {
                      if (!onImageRatioMeasured) return;
                      const img = event.currentTarget;
                      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                        onImageRatioMeasured(entry.item_id, img.naturalWidth / img.naturalHeight);
                      }
                    }}
                    onError={() => {
                      if (imagePath) {
                        onImageError?.(imagePath, imageUrl);
                      }
                      setFailedUrls((prev) =>
                        prev[imageUrl] ? prev : { ...prev, [imageUrl]: true }
                      );
                    }}
                    className={imgClassName}
                  />
                )}
              </div>
            );
          })}

          {/* Subtle burgundy selection outline + 4 corner resize handles + top rotation handle */}
          {selectedEntry && selectedVisibleRect && (
            <div
              className="pointer-events-none absolute"
              style={{
                left: `${selectedEntry.position_x * 100}%`,
                top: `${selectedEntry.position_y * 100}%`,
                width: `${selectedEntry.width * 100}%`,
                height: `${selectedEntry.height * 100}%`,
                transform: `translate(-50%, -50%) rotate(${selectedEntry.rotation}deg)`,
                zIndex: 1100,
              }}
            >
              <div
                className="absolute rounded-[3px] border-[1.5px] border-rack-accent/80 shadow-[0_0_0_1px_rgba(255,255,255,0.45)]"
                style={{
                  left: `${selectedVisibleRect.left * 100}%`,
                  top: `${selectedVisibleRect.top * 100}%`,
                  width: `${selectedVisibleRect.width * 100}%`,
                  height: `${selectedVisibleRect.height * 100}%`,
                }}
              >
                {/* Top Rotation Handle */}
                {onRotateItem && (
                  <div
                    className={[
                      'pointer-events-none absolute left-1/2 flex -translate-x-1/2 flex-col items-center',
                      rotateHandleInsideTop ? 'top-1.5' : '-top-6',
                    ].join(' ')}
                  >
                    <button
                      type="button"
                      onPointerDown={handleRotateHandlePointerDown}
                      aria-label={`Rotate ${selectedEntry.item?.item_name ?? 'garment'}`}
                      title="Drag to rotate"
                      className="pointer-events-auto flex h-5 w-5 cursor-grab items-center justify-center rounded-full border-[1.5px] border-rack-accent bg-rack-surface text-rack-accent shadow-xs transition-colors hover:bg-rack-accent hover:text-white active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rack-accent"
                    >
                      <svg
                        className="h-2.5 w-2.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0 3.181 3.183a8.25 8.25 0 0 0 13.803-3.7M4.031 9.865a8.25 8.25 0 0 1 13.803-3.7l3.181 3.182"
                        />
                      </svg>
                    </button>
                    {!rotateHandleInsideTop && (
                      <span className="h-1.5 w-[1.5px] bg-rack-accent/65" aria-hidden="true" />
                    )}
                  </div>
                )}

                {/* Four Proportional Corner Resize Handles */}
                {onResizeItem && (
                  <>
                    <button
                      type="button"
                      onPointerDown={(e) => handleResizeHandlePointerDown('nw', e)}
                      aria-label="Resize from top-left corner"
                      className="pointer-events-auto absolute -left-2.5 -top-2.5 flex h-5 w-5 cursor-nwse-resize items-center justify-center focus-visible:outline-2 focus-visible:outline-rack-accent"
                    >
                      <span className="h-2 w-2 rounded-[1.5px] border-[1.5px] border-rack-accent bg-rack-surface shadow-xs" />
                    </button>
                    <button
                      type="button"
                      onPointerDown={(e) => handleResizeHandlePointerDown('ne', e)}
                      aria-label="Resize from top-right corner"
                      className="pointer-events-auto absolute -right-2.5 -top-2.5 flex h-5 w-5 cursor-nesw-resize items-center justify-center focus-visible:outline-2 focus-visible:outline-rack-accent"
                    >
                      <span className="h-2 w-2 rounded-[1.5px] border-[1.5px] border-rack-accent bg-rack-surface shadow-xs" />
                    </button>
                    <button
                      type="button"
                      onPointerDown={(e) => handleResizeHandlePointerDown('sw', e)}
                      aria-label="Resize from bottom-left corner"
                      className="pointer-events-auto absolute -bottom-2.5 -left-2.5 flex h-5 w-5 cursor-nesw-resize items-center justify-center focus-visible:outline-2 focus-visible:outline-rack-accent"
                    >
                      <span className="h-2 w-2 rounded-[1.5px] border-[1.5px] border-rack-accent bg-rack-surface shadow-xs" />
                    </button>
                    <button
                      type="button"
                      onPointerDown={(e) => handleResizeHandlePointerDown('se', e)}
                      aria-label="Resize from bottom-right corner"
                      className="pointer-events-auto absolute -bottom-2.5 -right-2.5 flex h-5 w-5 cursor-nwse-resize items-center justify-center focus-visible:outline-2 focus-visible:outline-rack-accent"
                    >
                      <span className="h-2 w-2 rounded-[1.5px] border-[1.5px] border-rack-accent bg-rack-surface shadow-xs" />
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Subtle live rotation angle indicator while rotating */}
          {activeInteractionMode === 'rotate' && liveRotationAngle !== null && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none absolute left-1/2 top-3 z-[1150] -translate-x-1/2 rounded-full border border-rack-border bg-rack-surface/95 px-2.5 py-0.5 text-[11px] font-medium tabular-nums text-rack-text shadow-xs"
            >
              {Math.round(liveRotationAngle)}°
            </div>
          )}
        </div>
      )}
    </div>
  );
}
