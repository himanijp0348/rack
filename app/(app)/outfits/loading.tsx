export default function OutfitsLoading() {
  return (
    <div
      className="w-full animate-pulse space-y-5"
      aria-busy="true"
      aria-label="Loading outfits"
    >
      {/* Header skeleton */}
      <div className="flex flex-col justify-between gap-4 border-b border-rack-border/80 pb-4 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <div className="h-9 w-44 rounded bg-rack-border/70" />
          <div className="h-3.5 w-60 rounded bg-rack-border/50" />
        </div>
        <div className="h-11 w-36 rounded-lg bg-rack-border/70" />
      </div>

      {/* Controls skeleton */}
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div className="h-9 w-48 rounded-lg bg-rack-border/50" />
        <div className="flex gap-2.5">
          <div className="h-9 w-64 rounded-lg bg-rack-border/60" />
          <div className="h-9 w-32 rounded-lg bg-rack-border/50" />
        </div>
      </div>

      {/* 4-column desktop outfit grid skeleton */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((idx) => (
          <div
            key={idx}
            className="overflow-hidden rounded-xl border border-rack-border bg-rack-surface"
          >
            <div className="aspect-[3/4] w-full bg-[#F4F1EC]" />
            <div className="space-y-2 p-3.5">
              <div className="h-4 w-2/3 rounded bg-rack-border/70" />
              <div className="h-3 w-1/3 rounded bg-rack-border/50" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
