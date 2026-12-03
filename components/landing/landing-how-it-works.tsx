import Image from 'next/image';

import {
  LANDING_CONTAINER,
  LANDING_SECTION_HEIGHT,
  Reveal,
  SHOWCASE_GARMENTS,
  editorialSerif,
} from './landing-shared';

const CAPTURE_PIECES = [SHOWCASE_GARMENTS[0], SHOWCASE_GARMENTS[2]];
const DIGITIZE_TAGS = ['Outerwear', 'Camel', 'Blazer', 'Minimal'];
const REDISCOVER_PIECES = [SHOWCASE_GARMENTS[1], SHOWCASE_GARMENTS[4], SHOWCASE_GARMENTS[3]];

export function LandingHowItWorks() {
  return (
    <section
      id="how-it-works"
      data-snap-section
      className={`flex items-center border-y border-rack-border/70 bg-rack-surface py-14 sm:py-16 lg:py-6 ${LANDING_SECTION_HEIGHT}`}
    >
      <div className={LANDING_CONTAINER}>
        <Reveal className="max-w-[680px]">
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-rack-muted">
            GETTING STARTED
          </p>
          <h2
            className={`${editorialSerif.className} mt-2.5 text-[clamp(1.9rem,3.1vw,3.05rem)] font-normal leading-[1.05] tracking-[-0.025em] text-rack-text`}
          >
            From physical to digital.
          </h2>
        </Reveal>

        <div className="mt-6 grid grid-cols-1 gap-8 border-t border-rack-border pt-6 lg:grid-cols-3 lg:gap-10 [@media(min-height:820px)]:lg:mt-9 [@media(min-height:820px)]:lg:pt-8">
          {/* Step 01 */}
          <Reveal delayMs={0} className="flex flex-col">
            <div className="flex items-baseline gap-3">
              <span
                className={`${editorialSerif.className} text-[34px] font-normal leading-none tracking-[-0.03em] text-rack-accent lg:text-[40px]`}
              >
                01.
              </span>
              <h3
                className={`${editorialSerif.className} text-[25px] font-normal leading-tight tracking-[-0.02em] text-rack-text lg:text-[28px]`}
              >
                Capture.
              </h3>
            </div>

            <p className="mt-2.5 max-w-[360px] text-[14.5px] leading-[1.58] text-rack-muted lg:text-[15px]">
              Snap a clear photo of a favourite knit, jacket, or pair of trousers and drop it
              straight into Rack from your browser.
            </p>

            <div className="mt-4 grid h-[195px] grid-cols-2 gap-4 border border-rack-border/80 bg-rack-bg p-4 lg:mt-5 lg:h-[clamp(185px,26vh,245px)] lg:p-5">
              {CAPTURE_PIECES.map((garment) => (
                <div key={garment.id} className="relative h-full">
                  <Image
                    src={garment.src}
                    alt={garment.name}
                    fill
                    sizes="(max-width: 1024px) 40vw, 180px"
                    className="object-contain p-1.5"
                  />
                </div>
              ))}
            </div>
          </Reveal>

          {/* Step 02 */}
          <Reveal delayMs={80} className="flex flex-col">
            <div className="flex items-baseline gap-3">
              <span
                className={`${editorialSerif.className} text-[34px] font-normal leading-none tracking-[-0.03em] text-rack-accent lg:text-[40px]`}
              >
                02.
              </span>
              <h3
                className={`${editorialSerif.className} text-[25px] font-normal leading-tight tracking-[-0.02em] text-rack-text lg:text-[28px]`}
              >
                Digitize.
              </h3>
            </div>

            <p className="mt-2.5 max-w-[360px] text-[14.5px] leading-[1.58] text-rack-muted lg:text-[15px]">
              Each piece is automatically catalogued with its category, item type, color palette,
              pattern, and style descriptors.
            </p>

            <div className="mt-4 flex h-[195px] items-center gap-4 border border-rack-border/80 bg-rack-bg p-4 lg:mt-5 lg:h-[clamp(185px,26vh,245px)] lg:gap-5 lg:p-5">
              <div className="relative h-full w-1/2 shrink-0">
                <Image
                  src={SHOWCASE_GARMENTS[3].src}
                  alt={SHOWCASE_GARMENTS[3].name}
                  fill
                  sizes="(max-width: 1024px) 40vw, 180px"
                  className="object-contain p-1"
                />
              </div>

              <div className="flex min-w-0 flex-1 flex-col gap-2">
                {DIGITIZE_TAGS.map((tag) => (
                  <span
                    key={tag}
                    className="border border-rack-border bg-rack-surface px-3 py-1 text-[11.5px] font-medium text-rack-text lg:text-[12px]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </Reveal>

          {/* Step 03 */}
          <Reveal delayMs={160} className="flex flex-col">
            <div className="flex items-baseline gap-3">
              <span
                className={`${editorialSerif.className} text-[34px] font-normal leading-none tracking-[-0.03em] text-rack-accent lg:text-[40px]`}
              >
                03.
              </span>
              <h3
                className={`${editorialSerif.className} text-[25px] font-normal leading-tight tracking-[-0.02em] text-rack-text lg:text-[28px]`}
              >
                Rediscover.
              </h3>
            </div>

            <p className="mt-2.5 max-w-[360px] text-[14.5px] leading-[1.58] text-rack-muted lg:text-[15px]">
              Browse your entire wardrobe cleanly in one place and spot forgotten pieces ready to
              step back into your weekly rotation.
            </p>

            <div className="mt-4 grid h-[195px] grid-cols-3 gap-3 border border-rack-border/80 bg-rack-bg p-4 lg:mt-5 lg:h-[clamp(185px,26vh,245px)] lg:p-5">
              {REDISCOVER_PIECES.map((garment) => (
                <div key={garment.id} className="relative h-full">
                  <Image
                    src={garment.src}
                    alt={garment.name}
                    fill
                    sizes="(max-width: 1024px) 28vw, 120px"
                    className="object-contain p-1"
                  />
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
