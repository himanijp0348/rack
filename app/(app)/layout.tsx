import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import Nav from './nav';

// This layout wraps all authenticated app pages: /dashboard, /wardrobe, /outfits, /profile.
// It renders a sticky left sidebar (Nav) + a scrollable main content area.
// The root app/layout.tsx still wraps this with <html> and <body>.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect('/login');
  }

  return (
    <div className="flex min-h-screen">
      {/* ── Sidebar — sticky so it stays visible while main content scrolls ── */}
      <aside className="sticky top-0 h-screen w-52 shrink-0 border-r border-rack-border bg-rack-surface overflow-y-auto">
        <Nav />
      </aside>

      {/* ── Main content area ───────────────────────────────── */}
      <main className="flex-1 bg-rack-bg px-10 py-8">
        {children}
      </main>
    </div>
  );
}
