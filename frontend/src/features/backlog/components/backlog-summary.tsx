import { Button } from '../../../components/ui';
import { lt } from '../../../i18n';
import { TODO_MESSAGES } from '../constants/backlog.constants';
import { BacklogIcon, SparklesIcon } from '../../../assets/icons';

interface BacklogSummaryProps {
  totalCount: number;
  totalPoints: number;
  visibleCount: number;
  visiblePoints: number;
  filtered: boolean;
  /** Only the project owner may draft todos with AI. */
  canManage?: boolean;
  onGenerate?: () => void;
}

/** The ledger's title block: what the backlog is, and how much of it is in view. */
export function BacklogSummary({
  totalCount,
  totalPoints,
  visibleCount,
  visiblePoints,
  filtered,
  canManage = false,
  onGenerate,
}: BacklogSummaryProps) {
  return (
    <header className="flex flex-col gap-3 border-b border-border px-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
      <div className="flex min-w-0 gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-tone-soft text-tone">
          <BacklogIcon width={17} height={17} />
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
            {TODO_MESSAGES.heading}
          </p>
          <h2 className="font-display text-[15px] font-semibold tracking-tight text-foreground">
            {TODO_MESSAGES.summaryTitle}
          </h2>
          <p className="mt-0.5 max-w-xl text-xs leading-relaxed text-muted-foreground">
            {TODO_MESSAGES.summaryDescription}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {canManage && onGenerate ? (
          <Button type="button" size="sm" variant="outline" onClick={onGenerate}>
            <SparklesIcon width={14} height={14} />
            {lt('Generate with AI')}
          </Button>
        ) : null}

        <dl className="flex shrink-0 gap-2">
          <div className="min-w-[4.75rem] rounded-md border border-border bg-background px-2.5 py-1.5">
            <dt className="text-[10px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
              {filtered ? lt('Showing') : lt('Todos')}
            </dt>
            <dd className="font-display text-lg font-semibold tabular-nums text-foreground" aria-live="polite">
              {visibleCount}
              {filtered ? (
                <span className="ms-1 text-xs font-normal text-muted-foreground">/ {totalCount}</span>
              ) : null}
            </dd>
          </div>
          <div className="min-w-[4.75rem] rounded-md border border-border bg-background px-2.5 py-1.5">
            <dt className="text-[10px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
              {filtered ? lt('Points in view') : lt('Points')}
            </dt>
            <dd className="font-display text-lg font-semibold tabular-nums text-foreground" aria-live="polite">
              {visiblePoints}
              {filtered && visiblePoints !== totalPoints ? (
                <span className="ms-1 text-xs font-normal text-muted-foreground">/ {totalPoints}</span>
              ) : null}
            </dd>
          </div>
        </dl>
      </div>
    </header>
  );
}
