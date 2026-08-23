// /outfits — placeholder page
export default function OutfitsPage() {
  return (
    <div className="max-w-4xl space-y-6">

      {/* ── Page Header ─────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-rack-text">Outfits</h1>
        <a
          href="/outfits/create"
          className="rounded-lg bg-rack-accent px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-rack-accent-hover"
        >
          Create Outfit
        </a>
      </div>

      {/* ── Empty State ─────────────────────────────────────── */}
      <div className="rounded-xl border border-rack-border bg-rack-surface p-12 text-center">
        <p className="text-sm font-medium text-rack-text">No outfits yet.</p>
        <p className="mt-1 text-sm text-rack-muted">
          Combine items from your wardrobe to create your first outfit.
        </p>
      </div>

    </div>
  );
}
