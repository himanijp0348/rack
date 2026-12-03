export interface CategoryStyle {
  label: string;
  bgHex: string;
  textHex: string;
}

const CATEGORY_STYLE_MAP: Record<string, CategoryStyle> = {
  tops: {
    label: 'Tops',
    bgHex: '#F2DFE5',
    textHex: '#91465F',
  },
  bottoms: {
    label: 'Bottoms',
    bgHex: '#DFE8F2',
    textHex: '#45658A',
  },
  outerwear: {
    label: 'Outerwear',
    bgHex: '#E9E0D3',
    textHex: '#82613D',
  },
  dresses: {
    label: 'Dresses',
    bgHex: '#E9DFF2',
    textHex: '#79558F',
  },
  shoes: {
    label: 'Footwear',
    bgHex: '#DFE9DF',
    textHex: '#4C7055',
  },
  footwear: {
    label: 'Footwear',
    bgHex: '#DFE9DF',
    textHex: '#4C7055',
  },
  accessories: {
    label: 'Accessories',
    bgHex: '#F5E7CE',
    textHex: '#94702F',
  },
};

const FALLBACK_CATEGORY_STYLE: CategoryStyle = {
  label: 'Other',
  bgHex: '#EAE6E3',
  textHex: '#5C5450',
};

export function getCategoryStyle(category: string): CategoryStyle {
  const key = (category || '').trim().toLowerCase();
  if (key in CATEGORY_STYLE_MAP) {
    return CATEGORY_STYLE_MAP[key];
  }

  return {
    label: key ? key.charAt(0).toUpperCase() + key.slice(1) : FALLBACK_CATEGORY_STYLE.label,
    bgHex: FALLBACK_CATEGORY_STYLE.bgHex,
    textHex: FALLBACK_CATEGORY_STYLE.textHex,
  };
}
