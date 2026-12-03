import Image from 'next/image';
import Link from 'next/link';

import { LANDING_CONTAINER } from './landing-shared';

export function LandingFooter() {
  return (
    <footer className="shrink-0 border-t border-rack-border bg-rack-bg py-8 lg:py-7">
      <div className={LANDING_CONTAINER}>
        <div className="flex flex-col justify-between gap-8 sm:flex-row sm:items-start">
          <div className="max-w-[300px]">
            <Link href="/" className="inline-flex items-center overflow-visible">
              <Image
                src="/brand/rack-logo.png"
                alt="Rack"
                width={150}
                height={50}
                className="-ml-[34px] h-[46px] w-[138px] object-contain"
              />
            </Link>
            <p className="mt-2 text-[14px] leading-[1.55] text-rack-muted">
              Made for the clothes you love.
            </p>
          </div>

          <div className="flex gap-14 sm:gap-20">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-rack-muted">
                Explore
              </p>
              <ul className="mt-3 space-y-2 text-[14px] text-rack-text">
                <li>
                  <a href="#features" className="transition-colors hover:text-rack-accent">
                    Features
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="transition-colors hover:text-rack-accent">
                    How it works
                  </a>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-rack-muted">
                Account
              </p>
              <ul className="mt-3 space-y-2 text-[14px] text-rack-text">
                <li>
                  <Link href="/login" className="transition-colors hover:text-rack-accent">
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link href="/signup" className="transition-colors hover:text-rack-accent">
                    Get started
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-6 border-t border-rack-border pt-4">
          <p className="text-[12.5px] text-rack-muted">© 2026 Rack.</p>
        </div>
      </div>
    </footer>
  );
}
