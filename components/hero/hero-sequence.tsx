'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import './hero-sequence.css';

export interface HeroSequenceProps {
  className?: string;
}

interface GridGarmentCard {
  readonly id: 'sweater' | 'shirt' | 'jeans' | 'blazer' | 'trousers' | 'jacket';
  readonly title: string;
  readonly category: string;
  readonly color: string;
  readonly colorDotClass: string;
  readonly src: string;
  readonly selected: boolean;
  readonly selectIndex?: 1 | 2 | 3;
  readonly enterClass: string;
  readonly cellZClass: string;
  readonly outfitVarClass?: string;
  readonly garmentShadowClass?: string;
}

const GRID_ITEMS: ReadonlyArray<GridGarmentCard> = [
  {
    id: 'sweater',
    title: 'Cable-knit Sweater',
    category: 'Knitwear',
    color: 'Burgundy',
    colorDotClass: 'bg-rack-accent',
    src: '/hero/optimized/sweater.webp',
    selected: true,
    selectIndex: 1,
    enterClass: 'hero-anim-grid-card-1-enter',
    cellZClass: 'z-20',
    outfitVarClass:
      '[--outfit-tx:69.20%] [--outfit-ty:-6.45%] [--outfit-sc:1.579] [--outfit-rot:-1.5deg] sm:[--outfit-tx:77.80%] sm:[--outfit-ty:9.80%] sm:[--outfit-sc:1.204] lg:[--outfit-tx:79.15%] lg:[--outfit-ty:13.01%] lg:[--outfit-sc:1.075]',
    garmentShadowClass: 'drop-shadow-[2px_12px_20px_rgba(23,23,23,0.12)]',
  },
  {
    id: 'shirt',
    title: 'Cotton Shirt',
    category: 'Tops',
    color: 'Ivory',
    colorDotClass: 'bg-[#ECE7DF] border border-rack-border',
    src: '/hero/optimized/shirt.webp',
    selected: false,
    enterClass: 'hero-anim-grid-card-2-enter',
    cellZClass: 'z-0',
  },
  {
    id: 'jeans',
    title: 'Straight-Leg Jeans',
    category: 'Denim',
    color: 'Blue',
    colorDotClass: 'bg-[#4D6D93]',
    src: '/hero/optimized/jeans.webp',
    selected: true,
    selectIndex: 2,
    enterClass: 'hero-anim-grid-card-3-enter',
    cellZClass: 'z-10',
    outfitVarClass:
      '[--outfit-tx:-144.82%] [--outfit-ty:124.01%] [--outfit-sc:2.070] [--outfit-rot:-0.6deg] sm:[--outfit-tx:-136.41%] sm:[--outfit-ty:110.91%] sm:[--outfit-sc:1.578] lg:[--outfit-tx:-132.64%] lg:[--outfit-ty:105.28%] lg:[--outfit-sc:1.409]',
    garmentShadowClass: 'drop-shadow-[0_10px_18px_rgba(23,23,23,0.08)]',
  },
  {
    id: 'blazer',
    title: 'Tailored Blazer',
    category: 'Outerwear',
    color: 'Beige',
    colorDotClass: 'bg-[#C4A88B]',
    src: '/hero/optimized/blazer.webp',
    selected: true,
    selectIndex: 3,
    enterClass: 'hero-anim-grid-card-4-enter',
    cellZClass: 'z-30',
    outfitVarClass:
      '[--outfit-tx:139.11%] [--outfit-ty:-152.51%] [--outfit-sc:1.781] [--outfit-rot:1.5deg] sm:[--outfit-tx:131.98%] sm:[--outfit-ty:-124.59%] sm:[--outfit-sc:1.358] lg:[--outfit-tx:128.60%] lg:[--outfit-ty:-116.82%] lg:[--outfit-sc:1.213]',
    garmentShadowClass: 'drop-shadow-[0_12px_20px_rgba(23,23,23,0.10)]',
  },
  {
    id: 'trousers',
    title: 'Tailored Trousers',
    category: 'Bottoms',
    color: 'Black',
    colorDotClass: 'bg-[#1D1D1D]',
    src: '/hero/optimized/trousers.webp',
    selected: false,
    enterClass: 'hero-anim-grid-card-5-enter',
    cellZClass: 'z-0',
  },
  {
    id: 'jacket',
    title: 'Denim Jacket',
    category: 'Outerwear',
    color: 'Blue',
    colorDotClass: 'bg-[#466B95]',
    src: '/hero/optimized/jacket.webp',
    selected: false,
    enterClass: 'hero-anim-grid-card-6-enter',
    cellZClass: 'z-0',
  },
];

const OUTFIT_GARMENT_ANIM_CLASS: Partial<Record<GridGarmentCard['id'], string>> = {
  sweater: 'hero-anim-garment-outfit-sweater',
  jeans: 'hero-anim-garment-outfit-jeans',
  blazer: 'hero-anim-garment-outfit-blazer',
};

const SELECT_RING_CLASS: Record<1 | 2 | 3, string> = {
  1: 'hero-anim-select-ring-1',
  2: 'hero-anim-select-ring-2',
  3: 'hero-anim-select-ring-3',
};

/**
 * Reusable 16.5-second continuous physical-to-digital-to-outfit hero loop.
 * Pauses automatically when outside the viewport or when the browser tab is hidden.
 */
export function HeroSequence({ className = '' }: HeroSequenceProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [inViewport, setInViewport] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);

  useEffect(() => {
    const el = rootRef.current;
    let observer: IntersectionObserver | null = null;

    if (el && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) {
            setInViewport(entry.isIntersecting);
          }
        },
        { threshold: 0.05 }
      );
      observer.observe(el);
    }

    const handleVisibility = () => {
      setTabVisible(!document.hidden);
    };
    handleVisibility();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      observer?.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const isPaused = !inViewport || !tabVisible;

  return (
    <div
      ref={rootRef}
      data-paused={isPaused ? 'true' : undefined}
      className={`hero-seq-root flex w-full flex-col items-center [--extract-scale:3.02] sm:[--extract-scale:2.036] lg:[--extract-scale:1.441] ${className}`}
    >
      <div
        className="relative flex min-h-[500px] w-full items-center justify-center sm:min-h-[550px] lg:min-h-[590px]"
        aria-label="Continuous animation transitioning from a physical clothes rack to a digital wardrobe grid and coordinated three-piece outfit"
      >
        {/* ── 1 & 2. Stationary Transparent Physical Rack + Continuous Sweater Extraction ── */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="relative aspect-[2400/1340] w-[156%] shrink-0 sm:w-[132%] lg:w-[122%]">
            {/* Subtle ground shadow beneath the physical rack feet */}
            <div
              className="hero-anim-rack-shadow absolute blur-[6px]"
              style={{
                left: '24.5%',
                top: '87.4%',
                width: '51%',
                height: '2.4%',
                background:
                  'radial-gradient(ellipse at center, rgba(23, 23, 23, 0.11) 0%, rgba(23, 23, 23, 0.03) 58%, transparent 80%)',
              }}
            />

            {/* Stationary transparent full clothes rack */}
            <div className="hero-anim-rack-full absolute inset-0">
              <Image
                src="/hero/rack-full-transparent.png"
                alt="Physical brushed chrome clothes rack holding six garments"
                fill
                sizes="(max-width: 768px) 150vw, (max-width: 1280px) 130vw, 1269px"
                preload
                draggable={false}
                className="object-contain drop-shadow-[0_14px_24px_rgba(23,23,23,0.06)] select-none"
              />

              {/* Persistent #FAF9F7 slot mask over the original sweater region once overlay begins lifting */}
              <div
                className="hero-anim-rack-slot-mask absolute rounded-xl bg-rack-bg"
                style={{
                  left: '27.6%',
                  top: '18.2%',
                  width: '11.4%',
                  height: '37.8%',
                }}
              />
            </div>

            {/* Aligned transparent sweater + hanger overlay: glides continuously to center */}
            <div
              className="hero-anim-sweater-group-lift absolute"
              style={{
                left: '27.17%',
                top: '16.49%',
                width: '12.25%',
                height: '36.05%',
              }}
            >
              <div className="hero-anim-sweater-extract-sway relative h-full w-full">
                {/* Hanger layer (lifts smoothly upward once sweater reaches center) */}
                <div
                  className="hero-anim-hanger-detach absolute z-0"
                  style={{
                    left: '17.63%',
                    top: '0%',
                    width: '65.31%',
                    height: '20.69%',
                  }}
                >
                  <Image
                    src="/hero/optimized/hanger-regular.webp"
                    alt=""
                    aria-hidden="true"
                    fill
                    sizes="220px"
                    loading="eager"
                    draggable={false}
                    className="object-contain drop-shadow-[0_4px_6px_rgba(23,23,23,0.12)] select-none"
                  />
                </div>

                {/* Sweater layer */}
                <div
                  className="absolute z-10"
                  style={{
                    left: '0%',
                    top: '15.95%',
                    width: '100%',
                    height: '84.05%',
                  }}
                >
                  <Image
                    src="/hero/optimized/sweater.webp"
                    alt="Burgundy cable-knit sweater"
                    fill
                    sizes="300px"
                    loading="eager"
                    draggable={false}
                    className="object-contain drop-shadow-[0_12px_20px_rgba(23,23,23,0.12)] select-none"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── 3, 4 & 5. Centered AI Scan & Single Digital Wardrobe Card ── */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="hero-anim-single-card-wrap relative h-[400px] w-[262px] sm:h-[446px] sm:w-[290px]">
            {/* Card Surface */}
            <div className="hero-anim-card-shell absolute inset-0 flex flex-col overflow-hidden rounded-2xl border border-rack-border bg-rack-surface shadow-[0_16px_40px_rgba(23,23,23,0.06)]">
              <div className="flex-1 border-b border-rack-border/60 bg-rack-bg" />
              <div className="h-[102px] bg-rack-surface sm:h-[110px]" />
            </div>

            {/* Centered Sweater + Scan Brackets */}
            <div className="relative flex h-[298px] w-full items-center justify-center sm:h-[336px]">
              <div className="hero-anim-sweater-center relative aspect-[724/1000] w-[198px] sm:w-[224px]">
                <Image
                  src="/hero/optimized/sweater.webp"
                  alt="Burgundy cable-knit sweater"
                  fill
                  sizes="250px"
                  loading="eager"
                  draggable={false}
                  className="object-contain drop-shadow-[0_10px_18px_rgba(23,23,23,0.08)] select-none"
                />

                {/* Minimal AI Scan Overlay */}
                <div className="hero-anim-scan-brackets pointer-events-none absolute -inset-3">
                  <span className="absolute top-0 left-0 h-4 w-4 border-t-[1.5px] border-l-[1.5px] border-rack-accent/70" />
                  <span className="absolute top-0 right-0 h-4 w-4 border-t-[1.5px] border-r-[1.5px] border-rack-accent/70" />
                  <span className="absolute bottom-0 left-0 h-4 w-4 border-b-[1.5px] border-l-[1.5px] border-rack-accent/70" />
                  <span className="absolute right-0 bottom-0 h-4 w-4 border-r-[1.5px] border-b-[1.5px] border-rack-accent/70" />

                  <div className="hero-anim-scan-line absolute right-1 left-1">
                    <div
                      className="h-4 w-full -translate-y-full"
                      style={{
                        background:
                          'linear-gradient(to top, rgba(127, 41, 52, 0.08), transparent)',
                      }}
                    />
                    <div className="h-[1.5px] w-full bg-rack-accent/80 shadow-[0_0_8px_rgba(127,41,52,0.22)]" />
                  </div>
                </div>

                {/* Quiet recognition indicators */}
                <div className="hero-anim-scan-tag-1 absolute top-[18%] -right-4 sm:-right-12">
                  <div className="flex items-center gap-1.5 rounded-full border border-rack-border bg-rack-surface/95 px-2 py-0.5 shadow-2xs">
                    <span className="h-1.5 w-1.5 rounded-full bg-rack-accent" />
                    <span className="font-mono text-[9px] font-medium tracking-wider text-rack-muted uppercase">
                      Knitwear
                    </span>
                  </div>
                </div>

                <div className="hero-anim-scan-tag-2 absolute top-[48%] -left-4 sm:-left-11">
                  <div className="flex items-center gap-1.5 rounded-full border border-rack-border bg-rack-surface/95 px-2 py-0.5 shadow-2xs">
                    <span className="h-1.5 w-1.5 rounded-full bg-rack-accent" />
                    <span className="font-mono text-[9px] font-medium tracking-wider text-rack-muted uppercase">
                      Solid
                    </span>
                  </div>
                </div>

                <div className="hero-anim-scan-tag-3 absolute right-0 bottom-[16%] sm:-right-10">
                  <div className="flex items-center gap-1.5 rounded-full border border-rack-border bg-rack-surface/95 px-2 py-0.5 shadow-2xs">
                    <span className="h-1.5 w-1.5 rounded-full bg-rack-accent" />
                    <span className="font-mono text-[9px] font-medium tracking-wider text-rack-muted uppercase">
                      Burgundy
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Single Card Metadata */}
            <div className="hero-anim-card-meta absolute right-0 bottom-0 left-0 flex h-[102px] flex-col justify-center px-5 sm:h-[110px]">
              <h2 className="text-[15px] font-semibold tracking-tight text-rack-text">
                Cable-knit Sweater
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="rounded-md bg-rack-bg px-2 py-0.5 text-[11px] font-medium text-rack-muted">
                  Knitwear
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-md bg-rack-bg px-2 py-0.5 text-[11px] font-medium text-rack-text">
                  <span
                    className="h-2 w-2 rounded-full bg-rack-accent"
                    aria-hidden="true"
                  />
                  Burgundy
                </span>
                <span className="rounded-md bg-rack-bg px-2 py-0.5 text-[11px] font-medium text-rack-muted">
                  Solid
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ── 6, 7 & 8. 3x2 Digital Wardrobe Grid → Selection → Direct Outfit Assembly ── */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="relative grid w-full max-w-[348px] grid-cols-3 gap-2.5 sm:max-w-[580px] sm:gap-4 lg:max-w-[680px]">
            {GRID_ITEMS.map((item) => {
              const ringClass =
                item.selected && item.selectIndex
                  ? SELECT_RING_CLASS[item.selectIndex]
                  : '';
              const outfitAnimClass = OUTFIT_GARMENT_ANIM_CLASS[item.id] ?? '';

              if (!item.selected) {
                return (
                  <div key={item.id} className={`relative ${item.cellZClass}`}>
                    <div className="hero-anim-grid-unselected-fade">
                      <div className={`relative ${item.enterClass}`}>
                        <div className="flex flex-col overflow-hidden rounded-xl border border-rack-border bg-rack-surface shadow-[0_6px_18px_rgba(23,23,23,0.04)]">
                          <div className="aspect-[4/4.2] w-full border-b border-rack-border/60 bg-rack-bg p-2 sm:p-3">
                            <div className="relative h-full w-full">
                              <Image
                                src={item.src}
                                alt={item.title}
                                fill
                                sizes="(max-width: 640px) 100px, 190px"
                                loading="eager"
                                draggable={false}
                                className="object-contain select-none"
                              />
                            </div>
                          </div>
                          <div className="flex h-[46px] flex-col justify-center px-2 sm:h-[54px] sm:px-3 lg:h-[56px]">
                            <p className="truncate text-[11px] font-semibold tracking-tight text-rack-text sm:text-xs">
                              {item.title}
                            </p>
                            <div className="mt-1 flex items-center gap-1 text-[9px] text-rack-muted sm:text-[10px]">
                              <span className="truncate">{item.category}</span>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 truncate">
                                <span
                                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${item.colorDotClass}`}
                                  aria-hidden="true"
                                />
                                {item.color}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div key={item.id} className={`relative ${item.cellZClass}`}>
                  {/* Card Chrome & Selection Ring (no parent opacity animation on the garment image) */}
                  <div className="hero-anim-selected-card-chrome relative">
                    <div className={`relative ${item.enterClass}`}>
                      <div className="flex flex-col overflow-hidden rounded-xl border border-rack-border bg-rack-surface shadow-[0_6px_18px_rgba(23,23,23,0.04)]">
                        <div className="aspect-[4/4.2] w-full border-b border-rack-border/60 bg-rack-bg" />
                        <div className="flex h-[46px] flex-col justify-center px-2 sm:h-[54px] sm:px-3 lg:h-[56px]">
                          <p className="truncate text-[11px] font-semibold tracking-tight text-rack-text sm:text-xs">
                            {item.title}
                          </p>
                          <div className="mt-1 flex items-center gap-1 text-[9px] text-rack-muted sm:text-[10px]">
                            <span className="truncate">{item.category}</span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 truncate">
                              <span
                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${item.colorDotClass}`}
                                aria-hidden="true"
                              />
                              {item.color}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Selection Outline + Checkmark Badge (triggers sequentially 8.75s, +230ms) */}
                    {item.selectIndex && (
                      <div
                        className={`pointer-events-none absolute inset-0 rounded-xl border-[1.5px] border-rack-accent shadow-[0_0_0_2px_rgba(127,41,52,0.12)] ${ringClass}`}
                      >
                        <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-rack-accent text-white shadow-xs sm:top-2 sm:right-2 sm:h-5 sm:w-5">
                          <svg
                            className="h-2.5 w-2.5 sm:h-3 sm:w-3"
                            viewBox="0 0 12 12"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M2.5 6.2L4.9 8.6L9.5 3.6" />
                          </svg>
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Persistent Selected Garment Layer: stays mounted & full opacity from grid through final outfit */}
                  <div
                    className={`pointer-events-none absolute top-0 right-0 left-0 aspect-[4/4.2] p-2 sm:p-3 ${
                      item.outfitVarClass ?? ''
                    } ${outfitAnimClass}`}
                  >
                    <div className="relative h-full w-full">
                      <Image
                        src={item.src}
                        alt={item.title}
                        fill
                        sizes="(max-width: 640px) 130px, 240px"
                        loading="eager"
                        draggable={false}
                        className={`object-contain select-none ${
                          item.garmentShadowClass ?? ''
                        }`}
                      />
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Final Outfit Heading & Subtitle */}
            <div className="hero-anim-outfit-copy pointer-events-none absolute right-0 -bottom-12 left-0 text-center sm:bottom-[-4px] lg:bottom-[4px]">
              <h2 className="text-xl font-semibold tracking-tight text-rack-text sm:text-2xl">
                Your outfit.
              </h2>
              <p className="mt-0.5 text-xs font-normal text-rack-muted sm:text-sm">
                Three pieces. One look.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
