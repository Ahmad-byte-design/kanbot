export const PROJECT_ROUTES = {
  list: '/projects',
  project: (projectId: string) => `/projects/${projectId}`,
  backlog: (projectId: string) => `/projects/${projectId}/backlog`,
  board: (projectId: string) => `/projects/${projectId}/board`,
  timeline: (projectId: string) => `/projects/${projectId}/timeline`,
  sprints: (projectId: string) => `/projects/${projectId}/sprints`,
  sprint: (projectId: string, sprintId: string) =>
    `/projects/${projectId}/sprints/${sprintId}`,
  statuses: (projectId: string) => `/projects/${projectId}/statuses`,
  members: (projectId: string) => `/projects/${projectId}/members`,
  settings: (projectId: string) => `/projects/${projectId}/settings`,
} as const;

/** Route patterns for the router (params stay placeholders). */
export const PROJECT_ROUTE_PATTERNS = {
  project: '/projects/:projectId',
  backlog: '/projects/:projectId/backlog',
  board: '/projects/:projectId/board',
  timeline: '/projects/:projectId/timeline',
  sprints: '/projects/:projectId/sprints',
  sprint: '/projects/:projectId/sprints/:sprintId',
  statuses: '/projects/:projectId/statuses',
  members: '/projects/:projectId/members',
  settings: '/projects/:projectId/settings',
} as const;

export const PROJECT_LIMITS = {
  nameMax: 80,
  descriptionMax: 500,
  keyMin: 2,
  keyMax: 6,
} as const;

import { lt } from '../../../i18n';

export const PROJECT_MESSAGES = {
  get listTitle() { return lt('Projects'); },
  get listDescription() { return lt('Every project holds one backlog, its sprints and the todos inside them. Pick up where you left off, or start something new.'); },
  get emptyTitle() { return lt('Your first board is one project away'); },
  get emptyDescription() { return lt('A project keeps the backlog, sprints and todos for one piece of work together. Create one and Kanbot opens its backlog.'); },
  get keyHintCreate() { return lt('Optional — 2 to 6 letters. Leave it blank and Kanbot suggests one from the name.'); },
  get keyHintEdit() { return lt('Changing the key only affects new todos. Existing todos keep the key they were created with.'); },
  get deleteWarning() { return lt('This also deletes every todo and sprint inside it. This cannot be undone.'); },
} as const;
