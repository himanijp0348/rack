import Link from 'next/link';

import { FashionIconMarquee } from './fashion-marquee';
import { LANDING_CONTAINER, Reveal, editorialSerif } from './landing-shared';

export function LandingCta() {
  return (
    <div className="flex flex-1 flex-col justify-between bg-rack-accent text-rack-bg">
      <div className="flex flex-1 items-center py-12 sm:py-14 lg:py-6">
        <div className={LANDING_CONTAINER}>
          <Reveal className="mx-auto max-w-[760px] text-center">
            <h2
              className={`${editorialSerif.className} text-[clamp(2.2rem,4.3vw,3.9rem)] font-normal leading-[1.06] tracking-[-0.025em] text-rack-bg`}
            >
              Fall in love with your wardrobe again.
            </h2>

            <p className="mx-auto mt-3.5 max-w-[500px] text-[15.5px] leading-[1.6] text-rack-bg/85 sm:text-[17px]">
              Your next favourite look might already be in your closet.
            </p>

            <div className="mt-6">
              <Link
                href="/signup"
                className="inline-flex items-center justify-center rounded-full bg-rack-bg px-8 py-3 text-[15px] font-medium text-rack-accent transition-colors hover:bg-rack-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rack-bg focus-visible:ring-offset-2 focus-visible:ring-offset-rack-accent"
              >
                Start your wardrobe
              </Link>
            </div>
          </Reveal>
        </div>
      </div>

      <FashionIconMarquee />
    </div>
  );
}
