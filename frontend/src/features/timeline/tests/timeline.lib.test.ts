import { describe, expect, it } from 'vitest';
import type { Sprint, Todo } from '../../../types/api';
import {
  buildTimelineRange,
  buildTimelineTicks,
  dueGroupsFor,
  sprintTimelineRows,
  timelinePercent,
  timelineSpan,
  timelineTickStep,
} from '../lib/timeline';

function makeSprint(overrides: Partial<Sprint> = {}): Sprint {
  return {
    id: 's-1',
    projectId: 'p-1',
    name: 'Sprint 1',
    goal: '',
    startDate: null,
    endDate: null,
    status: 'planned',
    startedAt: null,
    completedAt: null,
    completedStats: null,
    summary: null,
    stats: {
      totalTodos: 0,
      doneTodos: 0,
      totalPoints: 0,
      donePoints: 0,
      byStatus: { todo: 0, in_progress: 0, in_review: 0, done: 0 },
    },
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
    ...overrides,
  };
}

function makeTodo(overrides: Partial<Todo> = {}): Todo {
  return {
    id: 't-1',
    projectId: 'p-1',
    sprintId: null,
    key: 'KAN-1',
    title: 'First todo',
    description: '',
    type: 'task',
    status: 'todo',
    priority: 'medium',
    storyPoints: null,
    labels: [],
    dueDate: null,
    order: 0,
    createdAt: '2026-10-01T10:00:00.000Z',
    updatedAt: '2026-10-01T10:00:00.000Z',
    completedAt: null,
    ...overrides,
  };
}

describe('timeline range', () => {
  it('returns null when nothing is dated', () => {
    expect(buildTimelineRange([null, undefined, ''], { today: '2026-11-05' })).toBeNull();
  });

  it('pads the window and always includes today', () => {
    const range = buildTimelineRange(['2026-11-01', '2026-11-10'], {
      today: '2026-11-05',
      paddingDays: 2,
    });

    expect(range).toEqual({ start: '2026-10-30', end: '2026-11-12', days: 14 });
  });

  it('extends the window to reach a distant today', () => {
    const range = buildTimelineRange(['2026-11-01'], { today: '2026-11-20', paddingDays: 0 });

    expect(range?.start).toBe('2026-11-01');
    expect(range?.end).toBe('2026-11-20');
    expect(range?.days).toBe(20);
  });
});

describe('timeline positions', () => {
  const range = { start: '2026-11-01', end: '2026-11-10', days: 10 };

  it('maps the first and last day onto the axis', () => {
    expect(timelinePercent('2026-11-01', range)).toBe(0);
    expect(timelinePercent('2026-11-10', range)).toBe(90);
  });

  it('clamps dates outside the window', () => {
    expect(timelinePercent('2026-10-01', range)).toBe(0);
    expect(timelinePercent('2027-01-01', range)).toBe(100);
  });

  it('gives a bar an inclusive width', () => {
    expect(timelineSpan('2026-11-02', '2026-11-04', range)).toEqual({
      left: 10,
      width: 30,
    });
    expect(timelineSpan('2026-11-04', '2026-11-02', range)).toEqual({
      left: 10,
      width: 30,
    });
  });
});

describe('timeline ticks', () => {
  it('uses a denser step for short windows', () => {
    expect(timelineTickStep(8)).toBe(1);
    expect(timelineTickStep(20)).toBe(3);
    expect(timelineTickStep(60)).toBe(7);
    expect(timelineTickStep(150)).toBe(14);
    expect(timelineTickStep(365)).toBe(30);
  });

  it('builds evenly spaced ticks from the range start', () => {
    const ticks = buildTimelineTicks({ start: '2026-11-01', end: '2026-11-14', days: 14 });

    expect(ticks).toHaveLength(5);
    expect(ticks[0]).toMatchObject({ date: '2026-11-01', left: 0 });
    expect(ticks[1]).toMatchObject({ date: '2026-11-04', left: 21.428571428571427 });
  });
});

describe('sprint rows', () => {
  it('keeps dated sprints in chronological order', () => {
    const rows = sprintTimelineRows([
      makeSprint({ id: 'late', name: 'Sprint 3', startDate: '2026-11-20', endDate: '2026-12-01' }),
      makeSprint({ id: 'early', name: 'Sprint 1', startDate: '2026-11-01', endDate: '2026-11-10' }),
      makeSprint({ id: 'undated', name: 'Sprint 2' }),
    ]);

    expect(rows.map((row) => row.sprint.id)).toEqual(['early', 'late']);
  });

  it('anchors a sprint that only has one date', () => {
    const rows = sprintTimelineRows([
      makeSprint({ id: 'start-only', startDate: '2026-11-01' }),
      makeSprint({ id: 'end-only', endDate: '2026-11-10' }),
    ]);

    expect(rows[0]).toMatchObject({ start: '2026-11-01', end: '2026-11-01' });
    expect(rows[1]).toMatchObject({ start: '2026-11-10', end: '2026-11-10' });
  });
});

describe('due groups', () => {
  const range = { start: '2026-11-01', end: '2026-11-10', days: 10 };

  it('groups todos by date and flags unfinished past work as overdue', () => {
    const groups = dueGroupsFor(
      [
        makeTodo({ id: 'a', dueDate: '2026-11-03', status: 'todo' }),
        makeTodo({ id: 'b', dueDate: '2026-11-03', status: 'done' }),
        makeTodo({ id: 'c', dueDate: '2026-11-08', status: 'todo' }),
        makeTodo({ id: 'd', dueDate: null }),
      ],
      range,
      { today: '2026-11-05', doneStatusIds: new Set(['done']) },
    );

    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({ date: '2026-11-03', overdue: true, left: 20 });
    expect(groups[0].todos.map((todo) => todo.id)).toEqual(['a', 'b']);
    expect(groups[1]).toMatchObject({ date: '2026-11-08', overdue: false, left: 70 });
  });

  it('does not flag a past date when every todo is done', () => {
    const groups = dueGroupsFor([makeTodo({ dueDate: '2026-11-03', status: 'done' })], range, {
      today: '2026-11-05',
      doneStatusIds: new Set(['done']),
    });

    expect(groups[0].overdue).toBe(false);
  });
});
