import Image from 'next/image';

import {
  LANDING_CONTAINER,
  LANDING_SECTION_HEIGHT,
  Reveal,
  SHOWCASE_GARMENTS,
  editorialSerif,
} from './landing-shared';

const PHILOSOPHY_BLAZER = SHOWCASE_GARMENTS[3];
const PHILOSOPHY_SWEATER = SHOWCASE_GARMENTS[0];
const PHILOSOPHY_TROUSERS = SHOWCASE_GARMENTS[4];

export function LandingPhilosophy() {
  return (
    <section
      id="about"
      data-snap-section
      className={`flex items-center border-y border-rack-border/70 bg-[#F4F1EC] py-14 sm:py-16 lg:py-8 ${LANDING_SECTION_HEIGHT}`}
    >
      <div className={LANDING_CONTAINER}>
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12 xl:gap-16">
          {/* Left: Editorial Copy & Emphasized Closing Statement */}
          <Reveal className="lg:col-span-6">
            <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-rack-muted">
              A FRESH PERSPECTIVE
            </p>

            <h2
              className={`${editorialSerif.className} mt-4 text-[clamp(2.5rem,4.7vw,4.5rem)] font-normal leading-[1.02] tracking-[-0.025em] text-rack-text`}
            >
              A closet full of clothes.
              <br />
              Nothing to wear?
            </h2>

            <p className="mt-5 max-w-[500px] text-[15.5px] leading-[1.68] text-rack-muted sm:text-[16.5px]">
              When pieces are folded in drawers and crowded behind closet doors, most of what you
              own fades out of daily rotation. You reach for the same five staples—not because you
              have too little, but because you cannot clearly see what is already there.
            </p>

            <blockquote className="mt-7 border-l-2 border-rack-accent pl-5">
              <p
                className={`${editorialSerif.className} max-w-[460px] text-[clamp(1.35rem,2.1vw,1.9rem)] italic leading-[1.3] tracking-[-0.015em] text-rack-accent`}
              >
                Maybe you don&apos;t need more clothes. Just a better way to see them.
              </p>
            </blockquote>
          </Reveal>

          {/* Right: Tasteful Editorial Clothing Composition */}
          <Reveal delayMs={100} className="lg:col-span-6">
            <div className="grid h-[380px] grid-cols-12 gap-3.5 sm:h-[430px] lg:h-[clamp(390px,56vh,520px)] lg:gap-4">
              {/* Primary Tall Garment Frame */}
              <div className="col-span-7 flex flex-col border border-rack-border bg-rack-surface p-3.5 sm:p-4">
                <div className="relative min-h-0 flex-1 bg-rack-bg">
                  <Image
                    src={PHILOSOPHY_BLAZER.src}
                    alt={PHILOSOPHY_BLAZER.name}
                    fill
                    sizes="(max-width: 1024px) 52vw, 380px"
                    className="object-contain p-4 xl:p-6"
                  />
                </div>
                <div className="mt-2.5 flex items-baseline justify-between border-t border-rack-border/70 pt-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-rack-accent">
                    01 · Outerwear
                  </span>
                  <span className="truncate text-[12px] text-rack-muted">
                    {PHILOSOPHY_BLAZER.name}
                  </span>
                </div>
              </div>

              {/* Stacked Secondary Garment Frames */}
              <div className="col-span-5 flex flex-col gap-3.5 xl:gap-4">
                <div className="flex min-h-0 flex-1 flex-col border border-rack-border bg-rack-surface p-3">
                  <div className="relative min-h-0 flex-1 bg-rack-bg">
                    <Image
                      src={PHILOSOPHY_SWEATER.src}
                      alt={PHILOSOPHY_SWEATER.name}
                      fill
                      sizes="(max-width: 1024px) 36vw, 240px"
                      className="object-contain p-2.5"
                    />
                  </div>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-rack-accent">
                      02 · Knitwear
                    </span>
                  </div>
                </div>

                <div className="flex min-h-0 flex-1 flex-col border border-rack-border bg-rack-surface p-3">
                  <div className="relative min-h-0 flex-1 bg-rack-bg">
                    <Image
                      src={PHILOSOPHY_TROUSERS.src}
                      alt={PHILOSOPHY_TROUSERS.name}
                      fill
                      sizes="(max-width: 1024px) 36vw, 240px"
                      className="object-contain p-2.5"
                    />
                  </div>
                  <div className="mt-2 flex items-baseline justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-[0.15em] text-rack-accent">
                      03 · Tailoring
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
