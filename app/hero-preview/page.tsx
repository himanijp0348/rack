import type { Metadata } from 'next';
import { HeroSequence } from '@/components/hero/hero-sequence';

export const metadata: Metadata = {
  title: 'Hero Preview — Rack',
  description: 'Isolated preview of the Rack physical-to-digital hero animation.',
  robots: { index: false, follow: false },
};

export default function HeroPreviewPage() {
  return (
    <main className="flex min-h-svh w-full items-center justify-center overflow-x-clip bg-rack-bg px-4 py-8 sm:px-8 lg:px-12">
      <div className="w-full max-w-[1040px]">
        <HeroSequence />
      </div>
    </main>
  );
}
