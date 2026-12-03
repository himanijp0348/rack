export default function DashboardLoading() {
  return (
    <div
      className="w-full max-w-[1320px] animate-pulse space-y-6"
      aria-busy="true"
      aria-label="Loading dashboard"
    >
      {/* Header skeleton */}
      <div className="flex flex-col justify-between gap-4 border-b border-rack-border/80 pb-5 sm:flex-row sm:items-end">
        <div className="space-y-2.5">
          <div className="h-3 w-40 rounded bg-rack-border/60" />
          <div className="h-9 w-64 rounded bg-rack-border/70" />
          <div className="h-3.5 w-52 rounded bg-rack-border/50" />
        </div>
        <div className="h-10 w-28 rounded-lg bg-rack-border/70" />
      </div>

      {/* Overview 3 metric cards skeleton */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="rounded-lg border border-rack-border bg-rack-surface px-5 py-4"
          >
            <div className="h-3 w-24 rounded bg-rack-border/60" />
            <div className="mt-2.5 h-8 w-12 rounded bg-rack-border/70" />
          </div>
        ))}
      </div>

      {/* Asymmetric 60:40 section skeleton */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-rack-border bg-[#F4F1EC] p-6 lg:col-span-7">
          <div className="h-3 w-28 rounded bg-rack-border/70" />
          <div className="mt-2.5 h-7 w-48 rounded bg-rack-border/80" />
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((card) => (
              <div
                key={card}
                className="rounded-lg border border-rack-border/70 bg-rack-surface p-2.5"
              >
                <div className="aspect-[4/5] w-full rounded bg-rack-bg" />
                <div className="mt-2 h-3 w-3/4 rounded bg-rack-border/60" />
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-rack-border bg-rack-surface p-6 lg:col-span-5">
          <div className="h-3 w-24 rounded bg-rack-border/60" />
          <div className="mt-2.5 h-7 w-44 rounded bg-rack-border/70" />
          <div className="mt-5 space-y-4">
            {[0, 1, 2, 3, 4, 5].map((bar) => (
              <div key={bar} className="space-y-1.5">
                <div className="flex justify-between">
                  <div className="h-3 w-20 rounded bg-rack-border/60" />
                  <div className="h-3 w-5 rounded bg-rack-border/60" />
                </div>
                <div className="h-2 w-full rounded-full bg-rack-bg" />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recently added 5-col skeleton */}
      <div className="space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="h-7 w-36 rounded bg-rack-border/70" />
          <div className="h-3.5 w-24 rounded bg-rack-border/60" />
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {[0, 1, 2, 3, 4].map((card) => (
            <div
              key={card}
              className="overflow-hidden rounded-lg border border-rack-border/80 bg-rack-surface"
            >
              <div className="aspect-[4/5] w-full bg-rack-bg" />
              <div className="space-y-1.5 p-3">
                <div className="h-3.5 w-3/4 rounded bg-rack-border/70" />
                <div className="h-3 w-1/2 rounded bg-rack-border/50" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Colour palette skeleton */}
      <div className="rounded-xl border border-rack-border bg-rack-surface p-6">
        <div className="h-7 w-44 rounded bg-rack-border/70" />
        <div className="mt-2 h-3.5 w-64 rounded bg-rack-border/50" />
        <div className="mt-5 h-4 w-full rounded-full bg-rack-bg" />
      </div>
    </div>
  );
}
