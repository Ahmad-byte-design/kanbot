/** A chart-shaped placeholder that keeps the page from jumping while data loads. */
export function TimelineSkeleton() {
  return (
    <div aria-hidden="true" className="mt-4 animate-pulse">
      <div className="mb-2 flex gap-4">
        <div className="h-3 w-32 rounded bg-muted" />
        <div className="h-3 w-24 rounded bg-muted" />
        <div className="h-3 w-20 rounded bg-muted" />
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="grid grid-cols-[190px_minmax(0,1fr)] border-b border-border">
          <div className="border-e border-border px-3 py-3">
            <div className="h-3 w-16 rounded bg-muted" />
          </div>
          <div className="h-10 px-3 py-3">
            <div className="h-2.5 w-full rounded bg-muted" />
          </div>
        </div>

        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="grid grid-cols-[190px_minmax(0,1fr)] border-b border-border last:border-b-0">
            <div className="space-y-2 border-e border-border px-3 py-3">
              <div className="h-3 w-24 rounded bg-muted" />
              <div className="h-2.5 w-16 rounded bg-muted" />
              <div className="h-2 w-28 rounded bg-muted" />
            </div>
            <div className="flex h-20 items-center px-3">
              <div
                className="h-7 rounded-md bg-muted"
                style={{ width: `${34 + row * 12}%`, marginInlineStart: `${row * 14}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
