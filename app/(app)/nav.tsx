'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';

// The list of navigation items.
// Each item has a label (display text) and an href (URL path).
const navItems = [
  { label: 'Dashboard', href: '/dashboard' },
  { label: 'Wardrobe',  href: '/wardrobe'  },
  { label: 'Outfits',   href: '/outfits'   },
  { label: 'Profile',   href: '/profile'   },
];

export default function Nav() {
  // usePathname() returns the current URL path, e.g. "/dashboard".
  // We use this to know which nav item is currently "active".
  const pathname = usePathname();

  return (
    <nav className="flex h-full flex-col px-3 py-7">
      {/* ── Brand ─────────────────────────────────────────────── */}
      <Link href="/dashboard" className="mb-8 block px-2">
        <Image
          src="/brand/rack-lockup.svg"
          alt="Rack"
          width={72}
          height={36}
          priority
        />
      </Link>

      {/* ── Nav Links ─────────────────────────────────────────── */}
      <ul className="flex flex-col gap-0.5">
        {navItems.map((item) => {
          // An item is active when the current path starts with its href.
          // e.g. "/wardrobe/add" should still highlight "Wardrobe".
          const isActive = pathname.startsWith(item.href);

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={[
                  // Base styles — all items share these
                  'flex items-center rounded-[10px] px-3 py-2 text-sm transition-colors',
                  isActive
                    // Active: burgundy text + very light warm tint background
                    ? 'bg-rack-border/40 font-medium text-rack-accent'
                    // Inactive: muted text, subtle hover
                    : 'font-normal text-rack-muted hover:bg-rack-border/30 hover:text-rack-text',
                ].join(' ')}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
