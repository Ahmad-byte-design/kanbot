import { TODO_STATUS_OPTIONS } from '../../backlog/constants/backlog.constants';

/** Loading placeholders shaped like the sprint header and its four columns. */
export function SprintBoardSkeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse">
      <div className="h-32 rounded-lg border border-border bg-card" />

      <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
        {TODO_STATUS_OPTIONS.map(({ value }) => (
          <div
            key={value}
            className="w-full shrink-0 grow-0 rounded-xl border border-border bg-card p-2 sm:w-[calc(50%-0.375rem)] sm:grow lg:w-[calc(25%-0.5625rem)]"
          >
            <div className="h-8 rounded-lg bg-muted" />
            <div className="mt-2 space-y-2">
              <div className="h-24 rounded-lg bg-muted/70" />
              <div className="h-20 rounded-lg bg-muted/50" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
