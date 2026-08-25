import Link from 'next/link';

// /wardrobe — placeholder page
export default function WardrobePage() {
  return (
    <div className="max-w-4xl space-y-6">

      {/* ── Page Header ─────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-rack-text">Wardrobe</h1>
        <Link
          href="/wardrobe/add"
          className="rounded-lg bg-rack-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover"
        >
          Add Item
        </Link>
      </div>

      {/* ── Empty State ─────────────────────────────────────── */}
      <div className="rounded-xl border border-rack-border bg-rack-surface p-12 text-center">
        <p className="text-sm font-medium text-rack-text">Your wardrobe is empty.</p>
        <p className="mt-1 text-sm text-rack-muted">
          Add your first clothing item to get started.
        </p>
      </div>

    </div>
  );
}
