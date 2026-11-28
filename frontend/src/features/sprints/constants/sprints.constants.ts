import { lt } from '../../../i18n';
import type { SprintStatus } from '../../../types/api';

export const SPRINT_LIMITS = {
  nameMax: 80,
  goalMax: 300,
  defaultLengthDays: 14,
} as const;

export const SPRINT_STATUS_LABELS: Record<SprintStatus, string> = {
  get planned() { return lt('Planned'); },
  get active() { return lt('Active'); },
  get completed() { return lt('Completed'); },
};

/** Badge classes, written out so Tailwind can see every variant. */
export const SPRINT_STATUS_STYLES: Record<SprintStatus, string> = {
  planned: 'bg-secondary text-secondary-foreground',
  active: 'bg-status-done-soft text-status-done',
  completed: 'bg-muted text-muted-foreground',
};

export const SPRINT_STATUS_DOTS: Record<SprintStatus, string> = {
  planned: 'bg-status-todo',
  active: 'bg-status-done',
  completed: 'bg-muted-foreground',
};

export const SPRINT_MESSAGES = {
  get pageTitle() { return lt('Sprints'); },
  get pageDescription() { return lt('Every sprint this project has run. Open one to see what shipped, what carried over and how much moved.'); },
  get plannedTitle() { return lt('Planned sprints'); },
  get plannedDescription() { return lt('Sprints waiting to start. Their todos stay out of the backlog until the sprint begins.'); },
  get create() { return lt('Create sprint'); },
  get createTitle() { return lt('Create a sprint'); },
  get createDescription() { return lt('Give the sprint a name and, if you like, a goal and dates. It stays planned until you start it.'); },
  get editTitle() { return lt('Edit sprint'); },
  get editDescription() { return lt('Update the name, goal or dates. The sprint keeps all of its todos.'); },
  get nameLabel() { return lt('Sprint name'); },
  get goalLabel() { return lt('Goal'); },
  get goalPlaceholder() { return lt('What should this sprint achieve?'); },
  get startDateLabel() { return lt('Start date'); },
  get endDateLabel() { return lt('End date'); },
  get dateHelper() { return lt('Optional. The end date must be on or after the start date.'); },
  get start() { return lt('Start sprint'); },
  get startTitle() { return lt('Start sprint'); },
  get startDescription() { return lt('Pick the dates. Starting the sprint opens its board.'); },
  get startDateHelper() { return lt('Defaults to today.'); },
  get endDateHelper() { return lt('Defaults to 14 days after the start.'); },
  get complete() { return lt('Complete sprint'); },
  get completeTitle() { return lt('Complete sprint'); },
  get completeDescription() { return lt('The sprint closes and its numbers are saved. Unfinished todos can go back to the backlog or into a planned sprint.'); },
  get deleteTitle() { return lt('Delete sprint'); },
  get deleteWarning() { return lt('Its todos return to the backlog. This only works for planned sprints and cannot be undone.'); },
  get boardTitle() { return lt('Sprint board'); },
  get boardEmptyTitle() { return lt('No sprint is running'); },
  get boardEmptyDescription() { return lt('Plan the next sprint in the backlog, then start it to open the board.'); },
  get boardGoToBacklog() { return lt('Plan in the backlog'); },
  get plannedEmptyTitle() { return lt('No sprint planned yet'); },
  get plannedEmptyDescription() { return lt('Create a sprint to group the work you want to finish next. Nothing moves until you add todos.'); },
  get sprintEmptyTodos() { return lt('No todos in this sprint yet'); },
  get sprintEmptyTodosHint() { return lt('Move work in from the backlog to shape this sprint.'); },
  get historyEmptyTitle() { return lt('No sprints yet'); },
  get historyEmptyDescription() { return lt('Sprints group work into a fixed window. Create one from the backlog, add a few todos and start it when you are ready.'); },
  get detailBack() { return lt('All sprints'); },
  get detailNotFound() { return lt('Sprint not found'); },
  get boardDone() { return lt('Everything in this sprint is done.'); },
  startBlocked: (activeName: string) => lt('"{activeName}" is still active. Complete it before starting another sprint.', { activeName }),
} as const;

export const sprintProgressLabel = () => lt('Sprint progress');
