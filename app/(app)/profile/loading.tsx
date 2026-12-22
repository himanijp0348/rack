export default function ProfileLoading() {
  return (
    <div
      className="mx-auto w-full max-w-4xl animate-pulse space-y-6"
      aria-busy="true"
      aria-label="Loading profile"
    >
      {/* Header skeleton */}
      <div className="space-y-2 border-b border-rack-border/80 pb-5">
        <div className="h-10 w-44 rounded bg-rack-border/70" />
        <div className="h-3.5 w-72 rounded bg-rack-border/50" />
      </div>

      {/* Overview banner skeleton */}
      <div className="flex flex-col justify-between gap-5 rounded-xl border border-rack-border bg-[#F4F1EC] p-6 sm:flex-row sm:items-center sm:p-7">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-full bg-rack-border/70 sm:h-20 sm:w-20" />
          <div className="space-y-2.5">
            <div className="h-6 w-44 rounded bg-rack-border/70" />
            <div className="h-3.5 w-52 rounded bg-rack-border/50" />
            <div className="h-3 w-36 rounded bg-rack-border/40" />
          </div>
        </div>
        <div className="h-10 w-28 rounded-lg bg-rack-border/70" />
      </div>

      {/* Section skeletons */}
      {[0, 1, 2].map((idx) => (
        <div
          key={idx}
          className="space-y-4 rounded-xl border border-rack-border bg-rack-surface p-6"
        >
          <div className="space-y-2">
            <div className="h-5 w-40 rounded bg-rack-border/70" />
            <div className="h-3.5 w-64 rounded bg-rack-border/45" />
          </div>
          <div className="h-20 w-full rounded-lg bg-rack-bg" />
        </div>
      ))}
    </div>
  );
}
