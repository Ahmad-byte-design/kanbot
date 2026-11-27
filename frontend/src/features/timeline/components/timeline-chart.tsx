import { Link } from 'react-router';
import type { Sprint, Todo } from '../../../types/api';
import { PROJECT_ROUTES } from '../../projects';
import { useProjectStatuses } from '../../projects/context/project-statuses-context';
import {
  completionPercent,
  formatSprintRange,
  progressPercent,
  sprintStats,
  todayIso,
  type SprintDateLabels,
} from '../../sprints/lib/sprint-meta';
import { SprintStatusBadge } from '../../sprints/components/sprint-status-badge';
import { useTranslation, type TranslateVars, type TranslationKey } from '../../../i18n';
import {
  TIMELINE_BAR_FILL_STYLES,
  TIMELINE_BAR_STYLES,
} from '../constants/timeline.constants';
import {
  buildTimelineRange,
  buildTimelineTicks,
  dueGroupsFor,
  formatTimelineTick,
  sprintTimelineRows,
  timelinePercent,
  timelineSpan,
  type TimelineDueGroup,
  type TimelineRange,
  type TimelineSprintRow,
  type TimelineTick,
} from '../lib/timeline';

type Translate = (key: TranslationKey, vars?: TranslateVars) => string;

function sprintDateLabels(t: Translate): SprintDateLabels {
  return {
    noDates: t('dates.noDates'),
    from: t('dates.from'),
    until: t('dates.until'),
    range: t('dates.range'),
    noEndDate: t('dates.noEndDate'),
    daysLeft: t('dates.daysLeft'),
    dayLeft: t('dates.dayLeft'),
    endsToday: t('dates.endsToday'),
    endedYesterday: t('dates.endedYesterday'),
    endedDaysAgo: t('dates.endedDaysAgo'),
  };
}

function sprintCountLabel(t: Translate, count: number): string {
  return count === 1
    ? t('timeline.sprintCountOne', { count })
    : t('timeline.sprintCount', { count });
}

function dueCountLabel(t: Translate, count: number): string {
  return count === 1 ? t('timeline.dueCountOne', { count }) : t('timeline.dueCount', { count });
}

interface TimelineChartProps {
  projectId: string;
  sprints: Sprint[];
  todos: Todo[];
  onOpenTodo: (todo: Todo) => void;
}

const ROW_GRID = 'grid grid-cols-[minmax(150px,190px)_minmax(0,1fr)]';

/** Center a label or marker on its date, flipping the shift for RTL layouts. */
function centerTransform(isRtl: boolean): string {
  return isRtl ? 'translateX(50%)' : 'translateX(-50%)';
}

/** Keep the first/last axis labels inside the chart instead of clipping them. */
function tickTransform(left: number, isRtl: boolean): string {
  if (left <= 1) return 'none';
  if (left >= 99) return isRtl ? 'translateX(100%)' : 'translateX(-100%)';
  return centerTransform(isRtl);
}

function TimelineGrid({
  ticks,
  todayLeft,
}: {
  ticks: TimelineTick[];
  todayLeft: number | null;
}) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {ticks.map((tick) => (
        <span
          key={tick.date}
          className="absolute inset-y-0 w-px bg-border/60"
          style={{ insetInlineStart: `${tick.left}%` }}
        />
      ))}
      {todayLeft === null ? null : (
        <span
          className="absolute inset-y-0 w-px bg-tone/70"
          style={{ insetInlineStart: `${todayLeft}%` }}
        />
      )}
    </div>
  );
}

function TimelineAxis({
  ticks,
  todayLeft,
  isRtl,
}: {
  ticks: TimelineTick[];
  todayLeft: number | null;
  isRtl: boolean;
}) {
  const { t } = useTranslation();

  return (
    <div className="relative h-10">
      {ticks.map((tick) => (
        <span
          key={tick.date}
          className="absolute bottom-1 text-[10px] whitespace-nowrap tabular-nums text-muted-foreground"
          style={{ insetInlineStart: `${tick.left}%`, transform: tickTransform(tick.left, isRtl) }}
        >
          {tick.label}
        </span>
      ))}

      {todayLeft === null ? null : (
        <span
          className="absolute top-0 z-10 inline-flex items-center gap-1 rounded-b-sm bg-tone px-1.5 py-0.5 text-[9px] font-semibold tracking-wide text-white shadow-sm"
          style={{ insetInlineStart: `${todayLeft}%`, transform: centerTransform(isRtl) }}
        >
          {t('timeline.today')}
        </span>
      )}
    </div>
  );
}

function DueMarkers({
  groups,
  isRtl,
  onOpenTodo,
}: {
  groups: TimelineDueGroup[];
  isRtl: boolean;
  onOpenTodo: (todo: Todo) => void;
}) {
  const { t, locale } = useTranslation();

  return (
    <>
      {groups.map((group) => {
        const date = formatTimelineTick(group.date, locale);
        const names = group.todos.map((todo) => `${todo.key} · ${todo.title}`).join('\n');
        const count = group.todos.length;
        const label =
          count === 1
            ? t('timeline.dueMarkerLabelOne', { count, date })
            : t('timeline.dueMarkerLabel', { count, date });

        return (
          <button
            key={group.date}
            type="button"
            onClick={() => onOpenTodo(group.todos[0])}
            aria-label={label}
            title={`${names}\n${t('timeline.dueOn', { date })}`}
            style={{ insetInlineStart: `${group.left}%`, transform: centerTransform(isRtl) }}
            className={[
              'absolute bottom-2 grid size-3.5 place-items-center rounded-full ring-2 ring-card',
              'outline-none transition-transform hover:scale-125 focus-visible:ring-[3px] focus-visible:ring-ring',
              group.overdue ? 'bg-rose-500' : 'bg-tone',
            ].join(' ')}
          >
            {count > 1 ? (
              <span className="text-[8px] leading-none font-bold text-white">{count}</span>
            ) : null}
          </button>
        );
      })}
    </>
  );
}

function SprintRow({
  projectId,
  row,
  range,
  ticks,
  todayLeft,
  isRtl,
  groups,
  onOpenTodo,
}: {
  projectId: string;
  row: TimelineSprintRow;
  range: TimelineRange;
  ticks: TimelineTick[];
  todayLeft: number | null;
  isRtl: boolean;
  groups: TimelineDueGroup[];
  onOpenTodo: (todo: Todo) => void;
}) {
  const { sprint } = row;
  const { t, locale } = useTranslation();
  const stats = sprintStats(sprint);
  const percent =
    sprint.status === 'completed' ? completionPercent(stats) : progressPercent(stats);
  const span = timelineSpan(row.start, row.end, range);
  const href = PROJECT_ROUTES.sprint(projectId, sprint.id);
  const dateLabels = sprintDateLabels(t);

  return (
    <li className={[ROW_GRID, 'border-t border-border'].join(' ')}>
      <div className="border-e border-border px-3 py-3">
        <Link
          to={href}
          className="block truncate font-display text-[13px] font-semibold tracking-tight text-foreground outline-none hover:text-tone focus-visible:ring-2 focus-visible:ring-ring"
          title={sprint.name}
        >
          {sprint.name}
        </Link>
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <SprintStatusBadge status={sprint.status} withDot />
        </div>
        <p className="mt-1.5 text-[10px] leading-relaxed text-muted-foreground">
          {formatSprintRange(sprint.startDate, sprint.endDate, locale, dateLabels)}
        </p>
        <p className="mt-0.5 text-[10px] tabular-nums text-muted-foreground">
          {t('timeline.sprintStats', {
            done: stats.doneTodos,
            total: stats.totalTodos,
            percent,
          })}
        </p>
      </div>

      <div className="relative h-20">
        <TimelineGrid ticks={ticks} todayLeft={todayLeft} />

        <Link
          to={href}
          aria-label={t('timeline.openSprint', { name: sprint.name })}
          title={t('timeline.sprintProgressTitle', { name: sprint.name, percent })}
          style={{ insetInlineStart: `${span.left}%`, width: `${span.width}%`, minWidth: 40 }}
          className={[
            'absolute top-3 flex h-7 items-center gap-2 overflow-hidden rounded-md border px-2',
            'text-[11px] font-medium text-foreground shadow-sm outline-none transition-colors',
            'focus-visible:ring-2 focus-visible:ring-ring',
            TIMELINE_BAR_STYLES[sprint.status],
          ].join(' ')}
        >
          <span
            aria-hidden="true"
            className={[
              'absolute inset-y-0 start-0',
              TIMELINE_BAR_FILL_STYLES[sprint.status],
            ].join(' ')}
            style={{ width: `${percent}%` }}
          />
          <span className="relative z-10 truncate">{sprint.name}</span>
          <span className="relative z-10 ms-auto shrink-0 text-[10px] tabular-nums text-muted-foreground">
            {percent}%
          </span>
        </Link>

        <DueMarkers groups={groups} isRtl={isRtl} onOpenTodo={onOpenTodo} />
      </div>
    </li>
  );
}

function BacklogRow({
  projectId,
  todoCount,
  groups,
  ticks,
  todayLeft,
  isRtl,
  onOpenTodo,
}: {
  projectId: string;
  todoCount: number;
  groups: TimelineDueGroup[];
  ticks: TimelineTick[];
  todayLeft: number | null;
  isRtl: boolean;
  onOpenTodo: (todo: Todo) => void;
}) {
  const { t } = useTranslation();

  return (
    <li className={[ROW_GRID, 'border-t border-border'].join(' ')}>
      <div className="border-e border-border px-3 py-3">
        <Link
          to={PROJECT_ROUTES.backlog(projectId)}
          className="block truncate font-display text-[13px] font-semibold tracking-tight text-foreground outline-none hover:text-tone focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t('timeline.backlogLabel')}
        </Link>
        <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">
          {t('timeline.backlogHint')}
        </p>
        <p className="mt-0.5 text-[10px] tabular-nums text-muted-foreground">
          {dueCountLabel(t, todoCount)}
        </p>
      </div>

      <div className="relative h-16">
        <TimelineGrid ticks={ticks} todayLeft={todayLeft} />
        <DueMarkers groups={groups} isRtl={isRtl} onOpenTodo={onOpenTodo} />
      </div>
    </li>
  );
}

function TimelineLegend() {
  const { t } = useTranslation();
  const items = [
    { label: t('timeline.legendActive'), className: 'border-tone/50 bg-tone/40' },
    { label: t('timeline.legendPlanned'), className: 'border-border bg-secondary' },
    { label: t('timeline.legendCompleted'), className: 'border-border bg-status-done/45' },
    { label: t('timeline.legendDue'), className: 'rounded-full border-0 bg-tone' },
    { label: t('timeline.legendOverdue'), className: 'rounded-full border-0 bg-rose-500' },
  ];

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border bg-card/60 px-3 py-2 text-[10px] text-muted-foreground">
      {items.map((item) => (
        <span key={item.label} className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className={['size-2.5 rounded-[3px] border', item.className].join(' ')}
          />
          {item.label}
        </span>
      ))}
    </div>
  );
}

/**
 * The Gantt itself. Sprints with dates become bars; todos with due dates become
 * markers on the matching row. A final row catches backlog and unscheduled work
 * so nothing dated is silently left out of the picture.
 */
export function TimelineChart({ projectId, sprints, todos, onOpenTodo }: TimelineChartProps) {
  const { t, locale, isRtl } = useTranslation();
  const statuses = useProjectStatuses();
  const doneStatusIds = new Set(statuses.filter((status) => status.done).map((status) => status.id));
  const today = todayIso();

  const rows = sprintTimelineRows(sprints);
  const datedSprintIds = new Set(rows.map((row) => row.sprint.id));
  const range = buildTimelineRange(
    [...rows.flatMap((row) => [row.start, row.end]), ...todos.map((todo) => todo.dueDate)],
    { today },
  );

  if (!range) return null;

  const ticks = buildTimelineTicks(range, locale);
  const todayLeft = timelinePercent(today, range);
  const todosBySprint = new Map<string, Todo[]>();
  const backlogTodos: Todo[] = [];

  for (const todo of todos) {
    if (todo.sprintId && datedSprintIds.has(todo.sprintId)) {
      const bucket = todosBySprint.get(todo.sprintId) ?? [];
      bucket.push(todo);
      todosBySprint.set(todo.sprintId, bucket);
    } else {
      backlogTodos.push(todo);
    }
  }

  const backlogGroups = dueGroupsFor(backlogTodos, range, { today, doneStatusIds });
  const dueTotal = todos.filter((todo) => todo.dueDate).length;

  return (
    <section aria-label={t('timeline.chartLabel')} className="mt-4">
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
        <span className="font-medium text-foreground">
          {formatSprintRange(range.start, range.end, locale, sprintDateLabels(t))}
        </span>
        <span>{sprintCountLabel(t, rows.length)}</span>
        <span>{dueCountLabel(t, dueTotal)}</span>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card shadow-[0_1px_1px_rgba(9,30,66,0.08)]">
        <div className="overflow-x-auto">
          <div className="min-w-[640px]">
            <div className={[ROW_GRID, 'bg-card/80'].join(' ')}>
              <div className="border-e border-border px-3 py-2 text-[10px] font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                {t('timeline.sprintColumn')}
              </div>
              <TimelineAxis ticks={ticks} todayLeft={todayLeft} isRtl={isRtl} />
            </div>

            <ol aria-label={t('timeline.chartLabel')}>
              {rows.map((row) => (
                <SprintRow
                  key={row.sprint.id}
                  projectId={projectId}
                  row={row}
                  range={range}
                  ticks={ticks}
                  todayLeft={todayLeft}
                  isRtl={isRtl}
                  groups={dueGroupsFor(todosBySprint.get(row.sprint.id) ?? [], range, {
                    today,
                    doneStatusIds,
                  })}
                  onOpenTodo={onOpenTodo}
                />
              ))}

              {backlogGroups.length > 0 ? (
                <BacklogRow
                  projectId={projectId}
                  todoCount={backlogGroups.reduce((total, group) => total + group.todos.length, 0)}
                  groups={backlogGroups}
                  ticks={ticks}
                  todayLeft={todayLeft}
                  isRtl={isRtl}
                  onOpenTodo={onOpenTodo}
                />
              ) : null}
            </ol>

            <TimelineLegend />
          </div>
        </div>
      </div>
    </section>
  );
}
