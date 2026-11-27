import { Button } from '../../../components/ui';
import { TODO_MESSAGES } from '../constants/backlog.constants';
import { BacklogIcon, SearchIcon } from '../../../assets/icons';

interface BacklogEmptyStateProps {
  filtered: boolean;
  /** Group members see a read-only empty state. */
  canManage?: boolean;
  onCreate: () => void;
  onClearFilters: () => void;
}

/** BL-1/BL-6 empty states for a filtered or truly empty backlog. */
export function BacklogEmptyState({
  filtered,
  canManage = true,
  onCreate,
  onClearFilters,
}: BacklogEmptyStateProps) {
  return (
    <div className="dot-grid px-5 py-10 text-center sm:px-8">
      <div className="mx-auto flex max-w-md flex-col items-center">
        <span className="grid size-10 place-items-center rounded-lg bg-secondary text-secondary-foreground">
          {filtered ? <SearchIcon width={19} height={19} /> : <BacklogIcon width={19} height={19} />}
        </span>

        <h3 className="mt-4 font-display text-lg font-semibold tracking-tight text-foreground">
          {filtered ? TODO_MESSAGES.filteredEmptyTitle : TODO_MESSAGES.emptyTitle}
        </h3>
        <p className="mt-1.5 max-w-sm text-[13px] leading-relaxed text-muted-foreground">
          {filtered ? TODO_MESSAGES.filteredEmptyDescription : TODO_MESSAGES.emptyDescription}
        </p>

        {filtered || canManage ? (
          <div className="mt-5 flex flex-col items-center gap-2 sm:flex-row">
            {filtered ? (
              <Button type="button" onClick={onClearFilters}>
                Clear filters
              </Button>
            ) : (
              <Button type="button" onClick={onCreate}>
                Create a todo
              </Button>
            )}

          </div>
        ) : null}
      </div>
    </div>
  );
}
