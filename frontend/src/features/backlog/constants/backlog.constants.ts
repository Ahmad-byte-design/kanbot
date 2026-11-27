import { lt } from '../../../i18n';
import type { TodoPriority, TodoStatus, TodoType } from '../../../types/api';
import type { TodoFilters } from '../types/todo.types';

/** The resting filter state; reusing the object keeps memo dependencies stable. */
export const EMPTY_TODO_FILTERS: TodoFilters = { search: '', priority: '', type: '' };

export const TODO_LIMITS = {
  titleMax: 200,
  descriptionMax: 5000,
  labelsMax: 10,
  labelMax: 30,
} as const;

/** The quick-create input is focused by the empty state, so it needs a stable id. */
export const QUICK_CREATE_INPUT_ID = 'backlog-quick-create';

/**
 * Getters resolve the string at access time so the current locale is picked up
 * whenever React re-renders after a language switch.
 */
export const TODO_MESSAGES = {
  get heading() { return lt('Backlog'); },
  get subtitle() { return lt('Everything not in a sprint, in one list. Shape it from top to bottom.'); },
  get summaryTitle() { return lt('Shape what comes next'); },
  get summaryDescription() { return lt('Work the board from top to bottom. Estimation and labels can wait until a todo is ready for a sprint.'); },
  get emptyTitle() { return lt('Your backlog is empty'); },
  get emptyDescription() { return lt('Add the first thing you might work on. A todo needs a title — everything else can wait until you shape it.'); },
  get filteredEmptyTitle() { return lt('No todos match these filters'); },
  get filteredEmptyDescription() { return lt('Try a different search, or clear the filters to see the whole backlog.'); },
  get quickCreatePlaceholder() { return lt('Create a todo and press Enter'); },
  get quickCreateHint() { return lt('Enter to add · Esc to clear'); },
  get keyHintEdit() { return lt('Changing the sprint moves this todo. Its key never changes, and completed sprints cannot receive todos.'); },
  get dragDisabled() { return lt('Clear the search and filters to drag cards. Status changes stay available from each card menu.'); },
  get boardLabel() { return lt('Backlog board'); },
  get emptyColumn() { return lt('Drop a todo here'); },
  get deleteWarning() { return lt('This removes the todo for good. It cannot be undone.'); },
  get deleteSuccess() { return lt('Todo deleted.'); },
  get subtasksTitle() { return lt('Subtasks'); },
  get subtasksHint() { return lt('Break the todo into small, checkable steps.'); },
  get addSubtask() { return lt('Add subtask'); },
  get subtaskPlaceholder() { return lt('What is the next small step?'); },
  get removeSubtask() { return lt('Remove subtask'); },
} as const;

export const TODO_TYPE_OPTIONS: { value: TodoType; label: string }[] = [
  { value: 'task', get label() { return lt('Task'); } },
  { value: 'story', get label() { return lt('Story'); } },
  { value: 'bug', get label() { return lt('Bug'); } },
  { value: 'epic', get label() { return lt('Epic'); } },
  { value: 'enhancement', get label() { return lt('Enhancement'); } },
];

export const TODO_STATUS_OPTIONS: { value: TodoStatus; label: string }[] = [
  { value: 'todo', get label() { return lt('To do'); } },
  { value: 'in_progress', get label() { return lt('In progress'); } },
  { value: 'in_review', get label() { return lt('In review'); } },
  { value: 'done', get label() { return lt('Done'); } },
];

export const TODO_PRIORITY_OPTIONS: { value: TodoPriority; label: string }[] = [
  { value: 'low', get label() { return lt('Low'); } },
  { value: 'medium', get label() { return lt('Medium'); } },
  { value: 'high', get label() { return lt('High'); } },
  { value: 'urgent', get label() { return lt('Urgent'); } },
];

export const TODO_STORY_POINT_OPTIONS = [
  { value: '', get label() { return lt('No estimate'); } },
  { value: '1', get label() { return lt('1 point'); } },
  { value: '2', get label() { return lt('2 points'); } },
  { value: '3', get label() { return lt('3 points'); } },
  { value: '5', get label() { return lt('5 points'); } },
  { value: '8', get label() { return lt('8 points'); } },
  { value: '13', get label() { return lt('13 points'); } },
];

export const TODO_TYPE_LABELS: Record<TodoType, string> = {
  get task() { return lt('Task'); },
  get story() { return lt('Story'); },
  get bug() { return lt('Bug'); },
  get epic() { return lt('Epic'); },
  get enhancement() { return lt('Enhancement'); },
};

export const TODO_STATUS_LABELS: Record<TodoStatus, string> = {
  get todo() { return lt('To do'); },
  get in_progress() { return lt('In progress'); },
  get in_review() { return lt('In review'); },
  get done() { return lt('Done'); },
};

export const TODO_PRIORITY_LABELS: Record<TodoPriority, string> = {
  get low() { return lt('Low'); },
  get medium() { return lt('Medium'); },
  get high() { return lt('High'); },
  get urgent() { return lt('Urgent'); },
};

/*
 * Full class strings (not interpolated) so Tailwind can find them. The colours
 * come from the type/priority/status tokens in index.css.
 */
export const TODO_TYPE_STYLES: Record<TodoType, string> = {
  task: 'bg-type-task-soft text-type-task',
  story: 'bg-type-story-soft text-type-story',
  bug: 'bg-type-bug-soft text-type-bug',
  epic: 'bg-type-epic-soft text-type-epic',
  enhancement: 'bg-type-enhancement-soft text-type-enhancement',
};

/** The tinted backing behind the type icon in a backlog row. */
export const TODO_TYPE_ICON_STYLES: Record<TodoType, string> = {
  task: 'bg-type-task-soft text-type-task',
  story: 'bg-type-story-soft text-type-story',
  bug: 'bg-type-bug-soft text-type-bug',
  epic: 'bg-type-epic-soft text-type-epic',
  enhancement: 'bg-type-enhancement-soft text-type-enhancement',
};

export const TODO_PRIORITY_STYLES: Record<TodoPriority, string> = {
  low: 'bg-priority-low-soft text-priority-low',
  medium: 'bg-priority-medium-soft text-priority-medium',
  high: 'bg-priority-high-soft text-priority-high',
  urgent: 'bg-priority-urgent-soft text-priority-urgent',
};

export const TODO_STATUS_STYLES: Record<TodoStatus, string> = {
  todo: 'bg-status-todo-soft text-status-todo',
  in_progress: 'bg-status-in-progress-soft text-status-in-progress',
  in_review: 'bg-status-in-review-soft text-status-in-review',
  done: 'bg-status-done-soft text-status-done',
};

/** Solid status dots for the board headers, written out for Tailwind. */
export const TODO_STATUS_DOTS: Record<TodoStatus, string> = {
  todo: 'bg-status-todo',
  in_progress: 'bg-status-in-progress',
  in_review: 'bg-status-in-review',
  done: 'bg-status-done',
};
