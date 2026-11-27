import type { AiSource, DraftTodo, StoryPoints, TodoPriority, TodoType } from '../../../types/api';
import { lt } from '../../../i18n';
import type { DraftTodoRow } from '../types/ai.types';

let nextId = 0;

/** Stable local ids for React keys; never sent to the server. */
export function localId(prefix: string): string {
  nextId += 1;
  return `${prefix}-${nextId}`;
}

export function draftRows(todos: DraftTodo[]): DraftTodoRow[] {
  return todos.map((todo) => ({ ...todo, id: localId('draft'), checked: true }));
}

export function checkedDrafts(rows: DraftTodoRow[]): DraftTodoRow[] {
  return rows.filter((row) => row.checked && row.title.trim().length > 0);
}

export function draftsTotalPoints(rows: DraftTodoRow[]): number {
  return rows.reduce(
    (total, row) => total + (row.checked ? (row.storyPoints ?? 0) : 0),
    0,
  );
}

export function sourceTone(source: AiSource | null | undefined): string {
  return source === 'ai'
    ? 'bg-tone-soft text-tone'
    : 'bg-muted text-muted-foreground';
}

export const TODO_TYPE_CHOICES: { value: TodoType; label: string }[] = [
  { value: 'task', get label() { return lt('Task'); } },
  { value: 'story', get label() { return lt('Story'); } },
  { value: 'bug', get label() { return lt('Bug'); } },
  { value: 'epic', get label() { return lt('Epic'); } },
  { value: 'enhancement', get label() { return lt('Enhancement'); } },
];

export const TODO_PRIORITY_CHOICES: { value: TodoPriority; label: string }[] = [
  { value: 'low', get label() { return lt('Low'); } },
  { value: 'medium', get label() { return lt('Medium'); } },
  { value: 'high', get label() { return lt('High'); } },
  { value: 'urgent', get label() { return lt('Urgent'); } },
];

export const STORY_POINT_CHOICES: { value: string; label: string }[] = [
  { value: '', get label() { return lt('No estimate'); } },
  { value: '1', get label() { return lt('1 point'); } },
  { value: '2', get label() { return lt('2 points'); } },
  { value: '3', get label() { return lt('3 points'); } },
  { value: '5', get label() { return lt('5 points'); } },
  { value: '8', get label() { return lt('8 points'); } },
  { value: '13', get label() { return lt('13 points'); } },
];

export function parsePoints(value: string): StoryPoints | null {
  if (!value) return null;
  const points = Number(value);
  return ([1, 2, 3, 5, 8, 13] as const).find((candidate) => candidate === points) ?? null;
}
