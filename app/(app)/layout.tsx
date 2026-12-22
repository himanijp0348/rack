import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import Nav from './nav';

function getSidebarUserInfo(metadata: unknown): {
  firstName: string;
  initials: string;
} {
  if (typeof metadata === 'object' && metadata !== null) {
    const rawName = (metadata as Record<string, unknown>).full_name;
    if (typeof rawName === 'string') {
      const parts = rawName.trim().split(/\s+/).filter(Boolean);
      if (parts.length > 0) {
        const firstName = parts[0];
        const initials =
          parts.length >= 2
            ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
            : parts[0].slice(0, 2).toUpperCase();
        return { firstName, initials };
      }
    }
  }

  return {
    firstName: 'Member',
    initials: 'M',
  };
}

// This layout wraps all authenticated app pages: /dashboard, /wardrobe, /outfits, /profile.
// It renders the collapsible sticky left sidebar (Nav) + a fluid main content area.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect('/login');
  }

  const { firstName, initials } = getSidebarUserInfo(user.user_metadata);

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      {/* ── Navigation — mobile header bar + collapsible sticky desktop sidebar ── */}
      <Nav userFirstName={firstName} userInitials={initials} />

      {/* ── Main content area — full width on mobile, fluid beside desktop sidebar ── */}
      <main className="min-w-0 flex-1 bg-rack-bg px-4 py-6 sm:px-8 md:px-10 md:py-8">
        {children}
      </main>
    </div>
  );
}
