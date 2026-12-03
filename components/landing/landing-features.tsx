import Image from 'next/image';

import {
  LANDING_CONTAINER,
  LANDING_SECTION_HEIGHT,
  Reveal,
  SHOWCASE_GARMENTS,
  editorialSerif,
} from './landing-shared';

const RECOGNITION_GARMENT = SHOWCASE_GARMENTS[0];

const RECOGNITION_ATTRIBUTES = [
  { label: 'Category', value: RECOGNITION_GARMENT.category },
  { label: 'Type', value: RECOGNITION_GARMENT.itemType },
  { label: 'Color', value: RECOGNITION_GARMENT.primaryColor },
  { label: 'Pattern', value: RECOGNITION_GARMENT.pattern },
  { label: 'Style', value: RECOGNITION_GARMENT.styles[0] },
] as const;

const FILTER_TABS = [
  { label: 'All', active: false },
  { label: 'Tops', active: false },
  { label: 'Bottoms', active: false },
  { label: 'Outerwear', active: true },
] as const;

const OUTERWEAR_GARMENTS = SHOWCASE_GARMENTS.filter(
  (garment) => garment.category === 'outerwear',
);

export function LandingFeatures() {
  return (
    <section
      id="features"
      data-snap-section
      className={`flex items-center bg-rack-bg py-14 sm:py-16 lg:py-6 ${LANDING_SECTION_HEIGHT}`}
    >
      <div className={LANDING_CONTAINER}>
        <Reveal className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-rack-muted">
              MEET RACK
            </p>
            <h2
              className={`${editorialSerif.className} mt-2.5 text-[clamp(1.9rem,3.1vw,3.05rem)] font-normal leading-[1.05] tracking-[-0.025em] text-rack-text`}
            >
              Everything you own. All in one place.
            </h2>
          </div>

          <p className="max-w-[380px] text-[14.5px] leading-[1.55] text-rack-muted lg:text-right">
            A calm digital archive built to organize every garment and keep your daily rotation in
            clear view.
          </p>
        </Reveal>

        <div className="mt-6 grid grid-cols-1 gap-8 border-t border-rack-border pt-6 lg:grid-cols-3 lg:gap-9 [@media(min-height:820px)]:lg:mt-9 [@media(min-height:820px)]:lg:pt-8">
          {/* 01 / YOUR DIGITAL CLOSET */}
          <Reveal delayMs={0} className="flex flex-col">
            <div className="h-[200px] border-b border-rack-border bg-[#F4F1EC]/75 p-3.5 lg:h-[clamp(185px,26vh,248px)] lg:p-4">
              <div className="grid h-full grid-cols-3 grid-rows-2 gap-2.5">
                {SHOWCASE_GARMENTS.map((garment) => (
                  <div
                    key={garment.id}
                    className="relative bg-rack-surface"
                  >
                    <Image
                      src={garment.src}
                      alt={garment.name}
                      fill
                      sizes="(max-width: 1024px) 28vw, 130px"
                      className="object-contain p-1.5"
                    />
                  </div>
                ))}
              </div>
            </div>

            <p className="mt-3.5 font-mono text-[11px] uppercase tracking-[0.2em] text-rack-accent lg:mt-4">
              01 / YOUR DIGITAL CLOSET
            </p>
            <h3
              className={`${editorialSerif.className} mt-1.5 text-[clamp(1.3rem,1.8vw,1.65rem)] font-normal leading-[1.15] tracking-[-0.02em] text-rack-text`}
            >
              Every hanger and shelf laid out cleanly.
            </h3>
            <p className="mt-1.5 text-[14.5px] leading-[1.55] text-rack-muted lg:text-[15px]">
              See sweaters, tailoring, and denim side by side on one quiet visual canvas instead of
              digging behind closet doors.
            </p>
          </Reveal>

          {/* 02 / INTELLIGENT RECOGNITION */}
          <Reveal delayMs={80} className="flex flex-col">
            <div className="h-[200px] border-b border-rack-border bg-[#F4F1EC]/75 p-3.5 lg:h-[clamp(185px,26vh,248px)] lg:p-4">
              <div className="flex h-full items-stretch gap-4">
                <div className="relative w-[42%] shrink-0 bg-rack-surface">
                  <Image
                    src={RECOGNITION_GARMENT.src}
                    alt={RECOGNITION_GARMENT.name}
                    fill
                    sizes="(max-width: 1024px) 34vw, 160px"
                    className="object-contain p-2.5"
                  />
                </div>

                <dl className="flex min-w-0 flex-1 flex-col justify-center divide-y divide-rack-border/80">
                  {RECOGNITION_ATTRIBUTES.map((attr) => (
                    <div
                      key={attr.label}
                      className="flex items-baseline justify-between gap-2 py-1.5 text-[12px] [@media(min-height:820px)]:py-2"
                    >
                      <dt className="text-rack-muted">{attr.label}</dt>
                      <dd className="truncate font-medium capitalize text-rack-text">
                        {attr.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            <p className="mt-3.5 font-mono text-[11px] uppercase tracking-[0.2em] text-rack-accent lg:mt-4">
              02 / INTELLIGENT RECOGNITION
            </p>
            <h3
              className={`${editorialSerif.className} mt-1.5 text-[clamp(1.3rem,1.8vw,1.65rem)] font-normal leading-[1.15] tracking-[-0.02em] text-rack-text`}
            >
              Upload a photo. Rack notes the details.
            </h3>
            <p className="mt-1.5 text-[14.5px] leading-[1.55] text-rack-muted lg:text-[15px]">
              Each garment is automatically read for category, item type, color, pattern, and style
              tags—ready to review anytime.
            </p>
          </Reveal>

          {/* 03 / EFFORTLESS ORGANIZATION */}
          <Reveal delayMs={160} className="flex flex-col">
            <div className="flex h-[200px] flex-col border-b border-rack-border bg-[#F4F1EC]/75 p-3.5 lg:h-[clamp(185px,26vh,248px)] lg:p-4">
              <div className="flex flex-wrap items-center gap-1.5 pb-2.5">
                {FILTER_TABS.map((tab) => (
                  <span
                    key={tab.label}
                    className={`px-2.5 py-1 text-[11px] font-medium ${
                      tab.active
                        ? 'bg-rack-accent text-white'
                        : 'bg-rack-surface text-rack-muted'
                    }`}
                  >
                    {tab.label}
                  </span>
                ))}
              </div>

              <div className="grid min-h-0 flex-1 grid-cols-2 gap-3">
                {OUTERWEAR_GARMENTS.map((garment) => (
                  <div
                    key={garment.id}
                    className="flex min-h-0 flex-col bg-rack-surface p-2"
                  >
                    <div className="relative min-h-0 flex-1">
                      <Image
                        src={garment.src}
                        alt={garment.name}
                        fill
                        sizes="(max-width: 1024px) 36vw, 170px"
                        className="object-contain p-1"
                      />
                    </div>
                    <p className="mt-1 truncate text-center text-[11px] font-medium text-rack-text">
                      {garment.name}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <p className="mt-3.5 font-mono text-[11px] uppercase tracking-[0.2em] text-rack-accent lg:mt-4">
              03 / EFFORTLESS ORGANIZATION
            </p>
            <h3
              className={`${editorialSerif.className} mt-1.5 text-[clamp(1.3rem,1.8vw,1.65rem)] font-normal leading-[1.15] tracking-[-0.02em] text-rack-text`}
            >
              Filter by category and find the right layer.
            </h3>
            <p className="mt-1.5 text-[14.5px] leading-[1.55] text-rack-muted lg:text-[15px]">
              Switch seamlessly between tops, bottoms, outerwear, and accessories to compare tones
              and silhouettes from your desk.
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
