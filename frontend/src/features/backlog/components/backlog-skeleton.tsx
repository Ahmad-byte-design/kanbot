/** Loading placeholder shaped like the backlog's ordered rows. */
export function BacklogSkeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse border-t border-border bg-board p-2 sm:p-3">
      <div className="mx-auto flex max-w-5xl flex-col gap-1.5">
        {[0, 1, 2, 3].map((row) => (
          <div
            key={row}
            className="flex items-start gap-2 rounded-lg border border-border bg-card p-2 sm:p-2.5"
          >
            <div className="mt-0.5 size-6 shrink-0 rounded bg-muted" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <div className="size-4 rounded bg-muted" />
                <div className="h-2.5 w-12 rounded bg-muted" />
                <div
                  className={[
                    'h-3 rounded bg-muted',
                    row % 2 === 0 ? 'w-2/5' : 'w-3/5',
                  ].join(' ')}
                />
              </div>
              <div className="mt-1.5 h-2.5 w-4/5 rounded bg-muted" />
              <div className="mt-2 flex items-center gap-2">
                <div className="h-2 w-20 rounded bg-muted" />
                <div className="h-2 w-12 rounded bg-muted" />
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <div className="flex items-center gap-1">
                <div className="h-4 w-12 rounded bg-muted" />
                <div className="size-5 rounded bg-muted" />
                <div className="size-7 rounded bg-muted" />
              </div>
              <div className="hidden items-center gap-1 sm:flex">
                <div className="h-4 w-10 rounded bg-muted" />
                <div className="h-4 w-10 rounded bg-muted" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
