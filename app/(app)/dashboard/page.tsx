// /dashboard — placeholder page
// This will eventually show a greeting, today's outfit, wardrobe overview,
// and recently added items. For now it's static placeholder content.
export default function DashboardPage() {
  return (
    <div className="max-w-4xl space-y-10">

      {/* ── Page Header ─────────────────────────────────────── */}
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-rack-text">
          Good morning, Alex.
        </h1>
        <p className="mt-1 text-sm text-rack-muted">
          Sunday, 24 August 2026
        </p>
      </div>

      {/* ── Today's Outfit ──────────────────────────────────── */}
      <section>
        <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-widest text-rack-muted">
          Today&apos;s Outfit
        </h2>
        <div className="rounded-[10px] border border-rack-border bg-rack-surface p-6">
          <p className="text-sm text-rack-muted">
            Outfit suggestions will appear here once your wardrobe is set up.
          </p>
        </div>
      </section>

      {/* ── Wardrobe Overview ───────────────────────────────── */}
      <section>
        <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-widest text-rack-muted">
          Wardrobe Overview
        </h2>
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Total Items', value: '—' },
            { label: 'Outfits',     value: '—' },
            { label: 'Last Added',  value: '—' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-[10px] border border-rack-border bg-rack-surface p-5"
            >
              <p className="text-xs text-rack-muted">{stat.label}</p>
              <p className="mt-1.5 text-2xl font-medium text-rack-text">
                {stat.value}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Recently Added ──────────────────────────────────── */}
      <section>
        <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-widest text-rack-muted">
          Recently Added
        </h2>
        <div className="rounded-[10px] border border-rack-border bg-rack-surface p-6">
          <p className="text-sm text-rack-muted">
            Your recently added wardrobe items will appear here.
          </p>
        </div>
      </section>

    </div>
  );
}
