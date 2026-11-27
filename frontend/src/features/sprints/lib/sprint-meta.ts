import {
  TODO_STATUSES,
  type Sprint,
  type SprintStats,
  type Todo,
  type TodoStatus,
} from '../../../types/api';
import type { SprintColumns, SprintFormValues } from '../types/sprints.types';
import { lt, useLocaleStore } from '../../../i18n';

const DAY_MS = 86_400_000;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Today in the user's local calendar as YYYY-MM-DD. */
export function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Date-only arithmetic in UTC, so DST never changes the result. */
export function addDaysIso(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** "2026-11-12" → "12 Nov 2026" (or the active locale's equivalent). Invalid values are returned untouched. */
export function formatSprintDate(value: string, locale?: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;

  const activeLocale = locale ?? useLocaleStore.getState().locale;
  return new Intl.DateTimeFormat(activeLocale === 'en' ? 'en-GB' : activeLocale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export interface SprintDateLabels {
  noDates: string;
  from: string;
  until: string;
  range: string;
  noEndDate: string;
  daysLeft: string;
  dayLeft: string;
  endsToday: string;
  endedYesterday: string;
  endedDaysAgo: string;
}

const DEFAULT_DATE_LABELS: SprintDateLabels = {
  get noDates() { return lt('No dates yet'); },
  get from() { return lt('From {date}'); },
  get until() { return lt('Until {date}'); },
  get range() { return lt('{start} – {end}'); },
  get noEndDate() { return lt('No end date'); },
  get daysLeft() { return lt('{count} days left'); },
  get dayLeft() { return lt('{count} day left'); },
  get endsToday() { return lt('Ends today'); },
  get endedYesterday() { return lt('Ended yesterday'); },
  get endedDaysAgo() { return lt('Ended {count} days ago'); },
};

function fillTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match,
  );
}

export function formatSprintRange(
  startDate: string | null,
  endDate: string | null,
  locale?: string,
  labels: SprintDateLabels = DEFAULT_DATE_LABELS,
): string {
  if (!startDate && !endDate) return labels.noDates;
  if (startDate && !endDate) {
    return fillTemplate(labels.from, { date: formatSprintDate(startDate, locale) });
  }
  if (!startDate && endDate) {
    return fillTemplate(labels.until, { date: formatSprintDate(endDate, locale) });
  }
  return fillTemplate(labels.range, {
    start: formatSprintDate(startDate as string, locale),
    end: formatSprintDate(endDate as string, locale),
  });
}

/** Whole days from today to the end date; negative when the date has passed. */
export function daysRemaining(endDate: string | null, from = todayIso()): number | null {
  if (!endDate) return null;

  const end = Date.parse(`${endDate}T00:00:00Z`);
  const start = Date.parse(`${from}T00:00:00Z`);
  if (Number.isNaN(end) || Number.isNaN(start)) return null;

  return Math.round((end - start) / DAY_MS);
}

export function daysRemainingLabel(
  endDate: string | null,
  from = todayIso(),
  labels: SprintDateLabels = DEFAULT_DATE_LABELS,
): string {
  const days = daysRemaining(endDate, from);
  if (days === null) return labels.noEndDate;
  if (days > 1) return fillTemplate(labels.daysLeft, { count: days });
  if (days === 1) return fillTemplate(labels.dayLeft, { count: days });
  if (days === 0) return labels.endsToday;
  if (days === -1) return labels.endedYesterday;
  return fillTemplate(labels.endedDaysAgo, { count: Math.abs(days) });
}

/** Round a ratio to a whole percentage, guarding the empty-sprint case. */
function percent(done: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((done / total) * 100);
}

/** Completion by todo count (SPR-7's completion %). */
export function completionPercent(stats: SprintStats): number {
  return percent(stats.doneTodos, stats.totalTodos);
}

/** The progress bar prefers story points and falls back to todo count. */
export function progressPercent(stats: SprintStats): number {
  return stats.totalPoints > 0
    ? percent(stats.donePoints, stats.totalPoints)
    : percent(stats.doneTodos, stats.totalTodos);
}

/** Flattens the board back into one list, column order preserved. */
export function flattenColumns(
  columns: SprintColumns,
  statuses: readonly string[] = TODO_STATUSES,
): Todo[] {
  return statuses.flatMap((status) => columns[status] ?? []);
}

/** Server order for sprint todos: status column, then `order`. */
export function sortSprintTodos(
  todos: Todo[],
  statuses: readonly string[] = TODO_STATUSES,
): Todo[] {
  const rank: Record<string, number> = {};
  statuses.forEach((status, index) => {
    rank[status] = index;
  });
  const fallback = statuses.length;

  return [...todos].sort(
    (a, b) =>
      (rank[a.status] ?? fallback) - (rank[b.status] ?? fallback) ||
      a.order - b.order ||
      a.createdAt.localeCompare(b.createdAt),
  );
}

export interface HorizontalBounds {
  left: number;
  right: number;
}

/**
 * The minimal `scrollLeft` delta that brings `target` fully inside `viewport`.
 *
 * The sprint board can be wider than its viewport, so after a card moves the
 * board follows it without scrolling the page. The delta is physical, which
 * keeps the maths correct in RTL: adding it to `scrollLeft` moves the content
 * toward the target in both writing directions.
 */
export function revealDelta(
  viewport: HorizontalBounds,
  target: HorizontalBounds,
  gutter = 4,
): number {
  const left = viewport.left + gutter;
  const right = viewport.right - gutter;

  if (target.left < left) return target.left - left;
  if (target.right > right) return target.right - right;
  return 0;
}

/**
 * The `position` the move endpoint expects when a card is dropped on another
 * card (or at the bottom of a column).
 *
 * The server removes the card from its source column first, so dropping below
 * its old place in the same column needs one step subtracted. Dropping onto a
 * card inserts before that card; dropping onto empty space appends.
 */
export function boardDropPosition(
  columns: SprintColumns,
  draggingId: string,
  targetStatus: TodoStatus,
  overId?: string,
): number {
  const sourceStatus = Object.keys(columns).find((status) =>
    (columns[status] ?? []).some((todo) => todo.id === draggingId),
  );
  const target = columns[targetStatus] ?? [];

  if (!overId) {
    return target.length - (sourceStatus === targetStatus ? 1 : 0);
  }

  const overIndex = target.findIndex((todo) => todo.id === overId);
  if (overIndex < 0) return target.length;

  const sourceIndex =
    sourceStatus === undefined
      ? -1
      : (columns[sourceStatus] ?? []).findIndex((todo) => todo.id === draggingId);

  if (sourceStatus === targetStatus && sourceIndex >= 0 && sourceIndex < overIndex) {
    return overIndex - 1;
  }

  return overIndex;
}

export function plannedSprints(sprints: Sprint[]): Sprint[] {
  return sprints.filter((sprint) => sprint.status === 'planned');
}

export function findActiveSprint(sprints: Sprint[]): Sprint | undefined {
  return sprints.find((sprint) => sprint.status === 'active');
}

/**
 * "Sprint 12" → next is 13. Names that do not end in a number fall back to the
 * number of existing sprints plus one, matching the server's default.
 */
export function nextSprintName(sprints: Sprint[]): string {
  const highest = sprints.reduce((max, sprint) => {
    const match = /(\d+)\s*$/.exec(sprint.name);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);

  return lt('Sprint {n}', { n: Math.max(highest + 1, sprints.length + 1) });
}

export function toSprintFormValues(sprint?: Sprint): SprintFormValues {
  return {
    name: sprint?.name ?? '',
    goal: sprint?.goal ?? '',
    startDate: sprint?.startDate ?? '',
    endDate: sprint?.endDate ?? '',
  };
}

export function isSprintFormDirty(initial: SprintFormValues, current: SprintFormValues): boolean {
  return (
    initial.name !== current.name ||
    initial.goal !== current.goal ||
    initial.startDate !== current.startDate ||
    initial.endDate !== current.endDate
  );
}

/** Prefer the snapshot a completed sprint saved; fall back to live numbers. */
export function sprintStats(sprint: Sprint): SprintStats & { carriedOver?: number } {
  if (sprint.status === 'completed' && sprint.completedStats) return sprint.completedStats;
  return sprint.stats;
}
