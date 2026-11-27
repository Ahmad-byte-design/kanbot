import { Link } from 'react-router';
import { CalendarIcon, SprintIcon } from '../../../assets/icons';
import { PROJECT_ROUTES } from '../../projects';
import { useTranslation } from '../../../i18n';

interface TimelineEmptyStateProps {
  projectId: string;
}

/**
 * Without a sprint window or a todo due date there is nothing to draw. The
 * empty state points at both places where a date can be added.
 */
export function TimelineEmptyState({ projectId }: TimelineEmptyStateProps) {
  const { t } = useTranslation();

  return (
    <section className="dot-grid mt-4 overflow-hidden rounded-lg border border-border bg-card px-6 py-10 text-center shadow-[0_1px_1px_rgba(9,30,66,0.08)]">
      <span className="mx-auto grid size-11 place-items-center rounded-lg border border-border bg-background text-muted-foreground">
        <CalendarIcon width={20} height={20} />
      </span>

      <h2 className="mt-4 font-display text-lg font-semibold tracking-tight text-foreground">
        {t('timeline.emptyTitle')}
      </h2>
      <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-muted-foreground">
        {t('timeline.emptyDescription')}
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <Link
          to={PROJECT_ROUTES.sprints(projectId)}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-3.5 text-[13px] font-medium text-primary-foreground outline-none transition-colors hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <SprintIcon width={15} height={15} />
          {t('timeline.emptySprints')}
        </Link>
        <Link
          to={PROJECT_ROUTES.backlog(projectId)}
          className="inline-flex h-9 items-center justify-center rounded-md border border-border px-3.5 text-[13px] font-medium text-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t('timeline.emptyBacklog')}
        </Link>
      </div>
    </section>
  );
}
