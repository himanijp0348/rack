// /profile — placeholder page
export default function ProfilePage() {
  return (
    <div className="max-w-2xl space-y-6">

      {/* ── Page Header ─────────────────────────────────────── */}
      <h1 className="text-2xl font-semibold text-rack-text">Profile</h1>

      {/* ── Placeholder Card ────────────────────────────────── */}
      <div className="rounded-xl border border-rack-border bg-rack-surface p-6 space-y-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-widest text-rack-muted">
            Name
          </p>
          <p className="text-sm text-rack-text">Alex</p>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-widest text-rack-muted">
            Email
          </p>
          <p className="text-sm text-rack-text">alex@example.com</p>
        </div>
      </div>

      <p className="text-xs text-rack-muted">
        Profile editing will be available once authentication is set up.
      </p>

    </div>
  );
}
