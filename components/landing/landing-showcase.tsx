import Image from 'next/image';

import {
  LANDING_CONTAINER,
  LANDING_SECTION_HEIGHT,
  Reveal,
  SHOWCASE_GARMENTS,
  editorialSerif,
} from './landing-shared';

const SIDEBAR_ITEMS = [
  { label: 'Dashboard', active: false },
  { label: 'Wardrobe', active: true },
  { label: 'Outfits', active: false },
  { label: 'Profile', active: false },
] as const;

export function LandingShowcase() {
  return (
    <section
      id="preview"
      data-snap-section
      className={`flex items-center bg-[#F4F1EC] py-14 sm:py-16 lg:py-5 ${LANDING_SECTION_HEIGHT}`}
    >
      <div className={LANDING_CONTAINER}>
        <Reveal className="mx-auto max-w-[700px] text-center">
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-rack-muted">
            A CLOSER LOOK
          </p>
          <h2
            className={`${editorialSerif.className} mt-2 text-[clamp(1.85rem,3vw,2.8rem)] font-normal leading-[1.05] tracking-[-0.025em] text-rack-text`}
          >
            Your closet. A whole new perspective.
          </h2>
          <p className="mt-1.5 text-[14px] leading-[1.5] text-rack-muted lg:text-[15px]">
            A calm desktop workspace built around clear garment imagery and effortless browsing.
          </p>
        </Reveal>

        <Reveal delayMs={80} className="mt-4 [@media(min-height:820px)]:mt-6">
          <div className="mx-auto max-w-[1160px] border border-rack-border bg-rack-surface shadow-[0_24px_60px_-36px_rgba(23,23,23,0.18)]">
            {/* Desktop Browser Top Bar */}
            <div className="flex items-center justify-between border-b border-rack-border bg-[#FAF9F7] px-4 py-1.5 [@media(min-height:820px)]:py-2">
              <div className="flex items-center gap-1.5" aria-hidden="true">
                <span className="h-2 w-2 rounded-full border border-rack-border bg-rack-surface" />
                <span className="h-2 w-2 rounded-full border border-rack-border bg-rack-surface" />
                <span className="h-2 w-2 rounded-full border border-rack-border bg-rack-surface" />
              </div>

              <span className="font-mono text-[11px] tracking-wide text-rack-muted">
                rack / wardrobe
              </span>

              <span className="w-10" aria-hidden="true" />
            </div>

            {/* Static Desktop App Shell */}
            <div className="flex flex-col md:flex-row">
              {/* Left App Sidebar matching app/(app)/nav.tsx */}
              <aside className="flex shrink-0 flex-row items-center justify-between border-b border-rack-border bg-rack-surface px-4 py-3 md:w-44 md:flex-col md:items-stretch md:justify-between md:border-b-0 md:border-r md:p-4 lg:w-48 [@media(min-height:820px)]:md:p-5">
                <div className="flex items-center gap-5 md:block">
                  <div className="flex items-center md:px-1.5">
                    <Image
                      src="/brand/rack-logo.png"
                      alt="Rack"
                      width={96}
                      height={32}
                      className="h-7 w-22 object-contain object-left [@media(min-height:820px)]:h-8 [@media(min-height:820px)]:w-24"
                    />
                  </div>

                  <div className="hidden md:mt-5 md:flex md:flex-col md:gap-1">
                    {SIDEBAR_ITEMS.map((item) => (
                      <div
                        key={item.label}
                        className={`rounded-lg px-3 py-1.5 text-[13px] [@media(min-height:820px)]:py-2 [@media(min-height:820px)]:text-sm ${
                          item.active
                            ? 'bg-rack-border/40 font-medium text-rack-accent'
                            : 'text-rack-muted'
                        }`}
                      >
                        {item.label}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center md:border-t md:border-rack-border md:pt-3">
                  <span className="px-1.5 text-[11.5px] text-rack-muted">6 pieces indexed</span>
                </div>
              </aside>

              {/* Main Wardrobe Workspace matching app/(app)/wardrobe/page.tsx */}
              <div className="flex-1 bg-rack-bg p-4 sm:p-5 [@media(min-height:820px)]:lg:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold tracking-tight text-rack-text [@media(min-height:820px)]:text-xl">
                      Wardrobe
                    </h3>
                    <p className="text-xs text-rack-muted">
                      Your digitized collection across categories
                    </p>
                  </div>

                  <span className="inline-flex items-center rounded-lg bg-rack-accent px-3.5 py-1.5 text-xs font-medium text-white [@media(min-height:820px)]:px-4 [@media(min-height:820px)]:py-2 [@media(min-height:820px)]:text-sm">
                    Add Item
                  </span>
                </div>

                <div className="mt-3.5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:gap-3.5 [@media(min-height:820px)]:mt-4 [@media(min-height:820px)]:gap-4">
                  {SHOWCASE_GARMENTS.map((garment) => (
                    <div
                      key={garment.id}
                      className="overflow-hidden rounded-xl border border-rack-border bg-rack-surface"
                    >
                      <div className="relative h-[116px] bg-rack-bg lg:h-[clamp(100px,15vh,144px)]">
                        <Image
                          src={garment.src}
                          alt={garment.name}
                          fill
                          sizes="(max-width: 640px) 44vw, (max-width: 1024px) 28vw, 240px"
                          className="object-contain p-2.5 [@media(min-height:820px)]:p-3.5"
                        />
                        <span className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[9px] font-medium uppercase tracking-wider text-white">
                          {garment.category}
                        </span>
                      </div>

                      <div className="p-2.5 [@media(min-height:820px)]:p-3">
                        <h4 className="truncate text-[12.5px] font-semibold text-rack-text [@media(min-height:820px)]:text-[13px]">
                          {garment.name}
                        </h4>
                        <p className="mt-0.5 text-[11px] capitalize text-rack-muted">
                          {garment.primaryColor} • {garment.itemType}
                        </p>
                        <div className="mt-1.5 hidden flex-wrap gap-1 [@media(min-height:820px)]:flex">
                          {garment.styles.map((style) => (
                            <span
                              key={style}
                              className="rounded bg-rack-bg px-1.5 py-0.5 text-[9.5px] font-medium capitalize text-rack-text"
                            >
                              {style}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
