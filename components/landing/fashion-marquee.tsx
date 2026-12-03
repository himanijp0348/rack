import type { ReactNode } from 'react';

interface MarqueeIcon {
  readonly id: string;
  readonly svg: ReactNode;
}

const FASHION_ICONS: ReadonlyArray<MarqueeIcon> = [
  {
    id: 'hanger',
    svg: (
      <>
        <path d="M12 7a2 2 0 1 0-1.9-2.6" />
        <path d="M12 7v2.2" />
        <path d="M12 9.2 3.4 15.2c-.6.4-.3 1.3.4 1.3h16.4c.7 0 1-.9.4-1.3L12 9.2Z" />
      </>
    ),
  },
  {
    id: 'tshirt',
    svg: (
      <path d="M8.5 4.5a3.5 3.5 0 0 0 7 0l4.5 3.2-2 3.6-2-.9V20H8V10.4l-2 .9-2-3.6 4.5-3.2Z" />
    ),
  },
  {
    id: 'shirt',
    svg: (
      <>
        <path d="M8.5 4h7l4.5 3.5-1.5 9.5H16v3H8v-3H5.5L4 7.5 8.5 4Z" />
        <path d="M9 4l3 3.5L15 4" />
        <path d="M12 7.5V20" />
        <path d="M8 10v7" />
        <path d="M16 10v7" />
      </>
    ),
  },
  {
    id: 'trousers',
    svg: (
      <>
        <path d="M7 4h10l1.5 16H14l-2-9.5L10 20H5.5L7 4Z" />
        <path d="M7 7h10" />
        <path d="M12 4v3" />
      </>
    ),
  },
  {
    id: 'jeans',
    svg: (
      <>
        <path d="M7 4h10l1 16h-4.2l-1.8-9-1.8 9H6L7 4Z" />
        <path d="M6.8 7h10.4" />
        <path d="M7 10a2.5 2.5 0 0 0 2.5-2.5" />
        <path d="M17 10a2.5 2.5 0 0 1-2.5-2.5" />
        <path d="M12 7v3.5" />
      </>
    ),
  },
  {
    id: 'blazer',
    svg: (
      <>
        <path d="M8.5 4 4 6.5l-1 9.5h3v4h12v-4h3l-1-9.5L15.5 4" />
        <path d="M8.5 4 12 11.5 15.5 4" />
        <path d="M12 11.5V20" />
        <path d="M6 9.5V16" />
        <path d="M18 9.5V16" />
        <path d="M7.8 15h2.4" />
        <path d="M13.8 15h2.4" />
      </>
    ),
  },
  {
    id: 'jacket',
    svg: (
      <>
        <path d="M8.5 4.5h7l4.5 3-1 9.5h-2.5V20H7.5v-3H5l-1-9.5 4.5-3Z" />
        <path d="M9 4.5 12 7l3-2.5" />
        <path d="M12 7v13" />
        <path d="M7.5 10v7" />
        <path d="M16.5 10v7" />
        <path d="M9 11h2" />
        <path d="M13 11h2" />
      </>
    ),
  },
  {
    id: 'hoodie',
    svg: (
      <>
        <path d="M8.5 6.5C8.5 4.3 10 3 12 3s3.5 1.3 3.5 3.5l4 2.5-1.2 8.5h-2V20H7.7v-2.5h-2L4.5 9l4-2.5Z" />
        <path d="M9.5 6.5a2.5 2.5 0 0 0 5 0" />
        <path d="M10.8 8.5v3" />
        <path d="M13.2 8.5v3" />
        <path d="M9.2 14.5h5.6l.7 3H8.5l.7-3Z" />
      </>
    ),
  },
  {
    id: 'dress',
    svg: (
      <>
        <path d="M8.5 4.5 7 9.5h10l-1.5-5a3.5 3.5 0 0 1-7 0Z" />
        <path d="M7 9.5 4.5 19.5h15L17 9.5" />
        <path d="M7 11.5h10" />
        <path d="M10 13.5 9 19.5" />
        <path d="M14 13.5l1 6" />
      </>
    ),
  },
  {
    id: 'sneakers',
    svg: (
      <>
        <path d="M3.5 15.5V12l3.5.5L10 8.5l2.5 2.5c2 1 4.5 1.3 6.5 1.6 1.2.2 2 1.2 2 2.4v1.5c0 .8-.7 1.5-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5Z" />
        <path d="M3.5 15.5h17.5" />
        <path d="M11.5 10l1.2-1.2" />
        <path d="M13.5 11l1.2-1.2" />
      </>
    ),
  },
  {
    id: 'heels',
    svg: (
      <path d="M5 10.5c1.5 3 4.2 5 6.8 5.2 2.2.2 4.5.3 7.2 1.3.7.3 1 .8 1 1.5H12.5c-2.8-1-4.5-3.3-6.5-5V19H4.5v-8.5H5Z" />
    ),
  },
  {
    id: 'handbag',
    svg: (
      <>
        <path d="M8.5 9V6.8a3.5 3.5 0 0 1 7 0V9" />
        <path d="M5.5 9h13l1.2 10.5H4.3L5.5 9Z" />
        <path d="M5.2 12.5h13.6" />
        <path d="M12 11.5v2" />
      </>
    ),
  },
  {
    id: 'necklace',
    svg: (
      <>
        <path d="M5.5 4.5c1.5 5 3.8 8.5 6.5 8.5s5-3.5 6.5-8.5" />
        <path d="M12 13l-2.2 3.2L12 19.5l2.2-3.3L12 13Z" />
      </>
    ),
  },
  {
    id: 'earrings',
    svg: (
      <>
        <circle cx="8" cy="6.2" r="0.8" />
        <circle cx="16" cy="6.2" r="0.8" />
        <path d="M8 8.5c-1.8 2.2-2.2 5.2-1 7.2a1.3 1.3 0 0 0 2 0c1.2-2 .8-5-1-7.2Z" />
        <path d="M16 8.5c-1.8 2.2-2.2 5.2-1 7.2a1.3 1.3 0 0 0 2 0c1.2-2 .8-5-1-7.2Z" />
      </>
    ),
  },
  {
    id: 'watch',
    svg: (
      <>
        <path d="M9 7.5V4h6v3.5" />
        <path d="M9 16.5V20h6v-3.5" />
        <circle cx="12" cy="12" r="5" />
        <path d="M12 9.5V12l1.8 1.2" />
      </>
    ),
  },
  {
    id: 'sunglasses',
    svg: (
      <>
        <path d="M3.5 10.5h17" />
        <path d="M4 10.5h6.2a2.5 2.5 0 0 1-.2 4.8H6.5A2.5 2.5 0 0 1 4 12.8v-2.3Z" />
        <path d="M13.8 10.5H20v2.3a2.5 2.5 0 0 1-2.5 2.5h-3.5a2.5 2.5 0 0 1-.2-4.8Z" />
        <path d="M10.2 11.2c1-.8 2.6-.8 3.6 0" />
      </>
    ),
  },
  {
    id: 'hat',
    svg: (
      <>
        <path d="M7.5 14.5 9 7.5c.3-1 1.4-1.5 3-1s2.7 0 3 1l1.5 7" />
        <path d="M8 12.8h8" />
        <path d="M2.5 15.5c3.5 1.3 15.5 1.3 19 0" />
      </>
    ),
  },
];

function MarqueeSequence({ prefix }: { prefix: string }) {
  return (
    <ul className="flex shrink-0 items-center">
      {FASHION_ICONS.map((icon) => (
        <li key={`${prefix}-${icon.id}`} className="shrink-0 px-6 sm:px-7">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.35}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-6 w-6 text-rack-bg/70 sm:h-[26px] sm:w-[26px]"
          >
            {icon.svg}
          </svg>
        </li>
      ))}
    </ul>
  );
}

export function FashionIconMarquee() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative flex h-16 w-full select-none items-center overflow-hidden border-t border-rack-bg/20 bg-rack-accent"
      style={{
        WebkitMaskImage:
          'linear-gradient(to right, transparent 0%, black 7%, black 93%, transparent 100%)',
        maskImage:
          'linear-gradient(to right, transparent 0%, black 7%, black 93%, transparent 100%)',
      }}
    >
      <div className="landing-marquee-track flex w-max items-center">
        <div className="flex shrink-0 items-center">
          <MarqueeSequence prefix="a1" />
          <MarqueeSequence prefix="a2" />
        </div>
        <div className="flex shrink-0 items-center">
          <MarqueeSequence prefix="b1" />
          <MarqueeSequence prefix="b2" />
        </div>
      </div>
    </div>
  );
}
