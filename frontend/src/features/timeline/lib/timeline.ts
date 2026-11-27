import type { Sprint, Todo } from '../../../types/api';
import { addDaysIso, todayIso } from '../../sprints/lib/sprint-meta';

const DAY_MS = 86_400_000;

/** The visible window of the Gantt chart, padded so bars never touch the edge. */
export interface TimelineRange {
  start: string;
  end: string;
  /** Number of calendar days covered, inclusive. */
  days: number;
}

export interface TimelineTick {
  date: string;
  /** Position from the inline start of the chart, 0–100. */
  left: number;
  label: string;
}

export interface TimelineSprintRow {
  sprint: Sprint;
  start: string;
  end: string;
}

export interface TimelineDueGroup {
  date: string;
  todos: Todo[];
  /** Position from the inline start of the chart, 0–100. */
  left: number;
  overdue: boolean;
}

export interface DueGroupOptions {
  today?: string;
  /** Status ids that count as done, so completed work never reads as overdue. */
  doneStatusIds?: ReadonlySet<string>;
}

function parseIso(value: string | null | undefined): number | null {
  if (!value) return null;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isNaN(time) ? null : time;
}

function toIso(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

const SHORT_DATE = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

const SHORT_DATE_FORMATTERS = new Map<string, Intl.DateTimeFormat>();

function shortDateFormatter(locale: string): Intl.DateTimeFormat {
  const cached = SHORT_DATE_FORMATTERS.get(locale);
  if (cached) return cached;
  const formatter = new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  SHORT_DATE_FORMATTERS.set(locale, formatter);
  return formatter;
}

/** "2026-11-08" → "8 Nov" (or the locale's short date). Invalid values are returned untouched. */
export function formatTimelineTick(date: string, locale = 'en'): string {
  const time = parseIso(date);
  if (time === null) return date;
  return (locale === 'en' ? SHORT_DATE : shortDateFormatter(locale)).format(new Date(time));
}

/**
 * The smallest window that contains every supplied date plus today, padded on
 * both sides. Returns null when nothing is dated yet.
 */
export function buildTimelineRange(
  dates: Array<string | null | undefined>,
  options: { today?: string; paddingDays?: number } = {},
): TimelineRange | null {
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  let hasDate = false;

  const consider = (time: number | null) => {
    if (time === null) return;
    if (time < min) min = time;
    if (time > max) max = time;
  };

  for (const date of dates) {
    const time = parseIso(date);
    if (time === null) continue;
    hasDate = true;
    consider(time);
  }

  // Nothing is dated: there is no window to draw, even though "today" exists.
  if (!hasDate) return null;

  consider(parseIso(options.today ?? todayIso()));

  if (!Number.isFinite(min) || !Number.isFinite(max)) return null;

  const padding = options.paddingDays ?? 2;
  const start = toIso(min - padding * DAY_MS);
  const end = toIso(max + padding * DAY_MS);
  const days = Math.round((parseIso(end)! - parseIso(start)!) / DAY_MS) + 1;

  return { start, end, days };
}

/** Position of a date inside the range, as a percentage from the inline start. */
export function timelinePercent(date: string, range: TimelineRange): number {
  const time = parseIso(date);
  const start = parseIso(range.start);
  if (time === null || start === null || range.days <= 0) return 0;

  const offset = (time - start) / DAY_MS;
  return clamp((offset / range.days) * 100, 0, 100);
}

/** Inline-start offset and width for a bar that covers both dates (inclusive). */
export function timelineSpan(
  start: string,
  end: string,
  range: TimelineRange,
): { left: number; width: number } {
  const startTime = parseIso(start);
  const endTime = parseIso(end);
  if (startTime === null || endTime === null || range.days <= 0) {
    return { left: 0, width: 0 };
  }

  const from = Math.min(startTime, endTime);
  const to = Math.max(startTime, endTime);
  const rangeStart = parseIso(range.start)!;
  const left = ((from - rangeStart) / DAY_MS / range.days) * 100;
  const width = (((to - from) / DAY_MS + 1) / range.days) * 100;

  return { left: clamp(left, 0, 100), width: clamp(width, 0, 100 - clamp(left, 0, 100)) };
}

/**
 * Choose a tick interval that keeps the axis readable: roughly six to twelve
 * labels whether the project spans two weeks or a year.
 */
export function timelineTickStep(days: number): number {
  if (days <= 10) return 1;
  if (days <= 24) return 3;
  if (days <= 70) return 7;
  if (days <= 180) return 14;
  return 30;
}

export function buildTimelineTicks(range: TimelineRange, locale = 'en'): TimelineTick[] {
  const step = timelineTickStep(range.days);
  const ticks: TimelineTick[] = [];

  for (let offset = 0; offset < range.days; offset += step) {
    const date = addDaysIso(range.start, offset);
    ticks.push({
      date,
      left: (offset / range.days) * 100,
      label: formatTimelineTick(date, locale),
    });
  }

  return ticks;
}

/**
 * Sprints that can be drawn as a bar. A sprint with only one date still gets a
 * one-day bar, anchored to the date it has. The rows read chronologically.
 */
export function sprintTimelineRows(sprints: Sprint[]): TimelineSprintRow[] {
  const statusRank: Record<Sprint['status'], number> = {
    active: 0,
    planned: 1,
    completed: 2,
  };

  return sprints
    .flatMap<TimelineSprintRow>((sprint) => {
      const start = sprint.startDate ?? sprint.endDate;
      const end = sprint.endDate ?? sprint.startDate;
      if (!start || !end || parseIso(start) === null || parseIso(end) === null) return [];

      return [
        {
          sprint,
          start: start <= end ? start : end,
          end: end >= start ? end : start,
        },
      ];
    })
    .sort(
      (a, b) =>
        a.start.localeCompare(b.start) ||
        a.end.localeCompare(b.end) ||
        statusRank[a.sprint.status] - statusRank[b.sprint.status] ||
        a.sprint.name.localeCompare(b.sprint.name),
    );
}

/** One marker per due date, so a busy day never stacks dots on top of each other. */
export function dueGroupsFor(
  todos: Todo[],
  range: TimelineRange,
  options: DueGroupOptions = {},
): TimelineDueGroup[] {
  const today = options.today ?? todayIso();
  const done = options.doneStatusIds ?? new Set<string>();
  const groups = new Map<string, Todo[]>();

  for (const todo of todos) {
    if (!todo.dueDate || parseIso(todo.dueDate) === null) continue;
    const bucket = groups.get(todo.dueDate) ?? [];
    bucket.push(todo);
    groups.set(todo.dueDate, bucket);
  }

  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, group]) => ({
      date,
      todos: group,
      left: timelinePercent(date, range),
      overdue: date < today && group.some((todo) => !done.has(todo.status)),
    }));
}
