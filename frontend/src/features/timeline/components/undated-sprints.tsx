import { Link } from 'react-router';
import type { Sprint } from '../../../types/api';
import { PROJECT_ROUTES } from '../../projects';
import { SprintStatusBadge } from '../../sprints/components/sprint-status-badge';
import { useTranslation } from '../../../i18n';

interface UndatedSprintsProps {
  projectId: string;
  sprints: Sprint[];
}

/**
 * Sprints without a start or end date cannot be placed on a Gantt axis. Rather
 * than hide them, list them below the chart with a way to add their dates.
 */
export function UndatedSprints({ projectId, sprints }: UndatedSprintsProps) {
  const { t } = useTranslation();

  return (
    <section className="mt-4 rounded-lg border border-dashed border-border bg-card/70 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-display text-sm font-semibold tracking-tight text-foreground">
            {t('timeline.undatedTitle')}
          </h3>
          <p className="mt-0.5 max-w-xl text-[11px] leading-relaxed text-muted-foreground">
            {t('timeline.undatedDescription')}
          </p>
        </div>
        <Link
          to={PROJECT_ROUTES.sprints(projectId)}
          className="inline-flex h-8 shrink-0 items-center justify-center rounded-md border border-border px-3 text-[11px] font-medium text-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t('timeline.undatedAction')}
        </Link>
      </div>

      <ul className="mt-3 flex flex-wrap gap-2">
        {sprints.map((sprint) => (
          <li key={sprint.id}>
            <Link
              to={PROJECT_ROUTES.sprint(projectId, sprint.id)}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-2.5 py-1 text-[11px] outline-none transition-colors hover:border-ring/50 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="font-medium text-foreground">{sprint.name}</span>
              <SprintStatusBadge status={sprint.status} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
