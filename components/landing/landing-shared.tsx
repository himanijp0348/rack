import localFont from 'next/font/local';

export { Reveal } from './reveal';

export const editorialSerif = localFont({
  src: [
    {
      path: '../../app/fonts/newsreader-latin-normal.woff2',
      weight: '400 500',
      style: 'normal',
    },
    {
      path: '../../app/fonts/newsreader-latin-italic.woff2',
      weight: '400 500',
      style: 'italic',
    },
  ],
  display: 'swap',
  fallback: ['Georgia', 'serif'],
});

export const LANDING_CONTAINER =
  'mx-auto w-full max-w-[1480px] px-6 sm:px-10 lg:px-12';

export const LANDING_SECTION_HEIGHT =
  'lg:min-h-[calc(100svh-var(--landing-nav-height,89px))]';

export interface ShowcaseGarment {
  readonly id: string;
  readonly name: string;
  readonly category: 'tops' | 'bottoms' | 'outerwear';
  readonly itemType: string;
  readonly primaryColor: string;
  readonly pattern: string;
  readonly styles: readonly [string, string];
  readonly src: string;
}

export const SHOWCASE_GARMENTS: ReadonlyArray<ShowcaseGarment> = [
  {
    id: 'sweater',
    name: 'Cable-knit Sweater',
    category: 'tops',
    itemType: 'sweater',
    primaryColor: 'burgundy',
    pattern: 'solid',
    styles: ['casual', 'minimal'],
    src: '/hero/optimized/sweater.webp',
  },
  {
    id: 'shirt',
    name: 'Cotton Button Shirt',
    category: 'tops',
    itemType: 'shirt',
    primaryColor: 'ivory',
    pattern: 'solid',
    styles: ['minimal', 'formal'],
    src: '/hero/optimized/shirt.webp',
  },
  {
    id: 'jeans',
    name: 'Straight-Leg Jeans',
    category: 'bottoms',
    itemType: 'jeans',
    primaryColor: 'blue',
    pattern: 'solid',
    styles: ['casual', 'streetwear'],
    src: '/hero/optimized/jeans.webp',
  },
  {
    id: 'blazer',
    name: 'Tailored Wool Blazer',
    category: 'outerwear',
    itemType: 'blazer',
    primaryColor: 'beige',
    pattern: 'solid',
    styles: ['formal', 'minimal'],
    src: '/hero/optimized/blazer.webp',
  },
  {
    id: 'trousers',
    name: 'Pleated Trousers',
    category: 'bottoms',
    itemType: 'trousers',
    primaryColor: 'black',
    pattern: 'solid',
    styles: ['formal', 'minimal'],
    src: '/hero/optimized/trousers.webp',
  },
  {
    id: 'jacket',
    name: 'Classic Denim Jacket',
    category: 'outerwear',
    itemType: 'jacket',
    primaryColor: 'blue',
    pattern: 'solid',
    styles: ['casual', 'streetwear'],
    src: '/hero/optimized/jacket.webp',
  },
];
