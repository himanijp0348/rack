import { Newsreader } from 'next/font/google';
import Link from 'next/link';
import { HeroSequence } from '@/components/hero/hero-sequence';

const editorialSerif = Newsreader({
  subsets: ['latin'],
  weight: ['400', '500'],
  display: 'swap',
});

export function LandingHero() {
  return (
    <section
      id="home"
      aria-labelledby="landing-hero-heading"
      data-snap-section
      className="w-full bg-rack-bg"
    >
      <div className="mx-auto flex w-full max-w-[1480px] flex-col items-center gap-10 px-6 pt-6 pb-14 sm:px-10 sm:pt-10 lg:min-h-[calc(100svh-var(--landing-nav-height,89px))] lg:flex-row lg:items-center lg:gap-6 lg:px-12 lg:py-3">
        {/* Left 40%: Stationary Editorial Copy & Primary CTA */}
        <div className="relative z-10 flex w-full flex-col items-start text-left lg:w-[40%] lg:shrink-0">
          <p className="text-xs font-medium tracking-[0.2em] text-rack-muted uppercase sm:text-[13px]">
            YOUR CLOSET, REDEFINED.
          </p>

          <h1
            id="landing-hero-heading"
            className={`${editorialSerif.className} mt-4 text-[clamp(2.75rem,5.4vw,5.25rem)] leading-[1.01] font-normal tracking-[-0.025em] text-rack-text`}
          >
            Your wardrobe, reimagined.
          </h1>

          <p className="mt-6 max-w-[38ch] text-[17px] leading-[1.6] font-normal text-rack-muted lg:text-lg">
            Digitize what you own. Rediscover your style. Make more of every piece.
          </p>

          <Link
            href="/signup"
            className="mt-9 inline-flex h-[50px] items-center justify-center rounded-lg bg-rack-accent px-8 text-[15px] font-medium text-white transition-colors hover:bg-rack-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rack-accent"
          >
            Get started
          </Link>
        </div>

        {/* Right 60%: Proportionally Scaled Hero Animation */}
        <div className="flex w-full items-center justify-center lg:w-[60%]">
          <div className="w-full origin-center lg:scale-[1.06] xl:scale-[1.16] min-[1500px]:scale-[1.24]">
            <HeroSequence />
          </div>
        </div>
      </div>
    </section>
  );
}
