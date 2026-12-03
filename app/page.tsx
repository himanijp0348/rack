import { LandingCta } from '@/components/landing/landing-cta';
import { LandingFeatures } from '@/components/landing/landing-features';
import { LandingFooter } from '@/components/landing/landing-footer';
import { LandingHero } from '@/components/landing/landing-hero';
import { LandingHowItWorks } from '@/components/landing/landing-how-it-works';
import { LandingNav } from '@/components/landing/landing-nav';
import { LandingPhilosophy } from '@/components/landing/landing-philosophy';
import { LandingShowcase } from '@/components/landing/landing-showcase';
import { LANDING_SECTION_HEIGHT } from '@/components/landing/landing-shared';

export default function Home() {
  return (
    <div
      data-landing-page="true"
      className="flex min-h-screen flex-col overflow-x-clip bg-rack-bg text-rack-text"
    >
      <LandingNav />
      <main className="flex-1">
        <LandingHero />
        <LandingPhilosophy />
        <LandingFeatures />
        <LandingHowItWorks />
        <LandingShowcase />
        <section
          id="closing"
          data-snap-section
          className={`flex flex-col ${LANDING_SECTION_HEIGHT}`}
        >
          <LandingCta />
          <LandingFooter />
        </section>
      </main>
    </div>
  );
}
