import { STYLES } from '@/lib/constants/clothing';

export const OUTFIT_OCCASIONS = [
  'everyday',
  'college',
  'work',
  'formal',
  'party',
  'travel',
  'date',
  'other',
] as const;

export const OUTFIT_STYLES = STYLES;

/**
 * Shared 3:4 portrait aspect ratio (width / height) for the normalized
 * invisible-mannequin outfit coordinate system across all previews and builders.
 */
export const OUTFIT_STAGE_ASPECT_RATIO = 3 / 4;

export function formatOutfitTagLabel(value: string): string {
  const trimmed = (value || '').trim();
  if (!trimmed) return '';
  return trimmed
    .split(/[_\s]+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}
