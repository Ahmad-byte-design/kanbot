/**
 * Domain logic shared by the routes: ownership checks, ordering, sprint stats
 * and serializers (record → API shape).
 */
import { db, type ProjectRecord, type SprintRecord, type TodoRecord, type UserRecord } from '../db/store.js';
import { conflict, notFound } from '../lib/errors.js';
import {
  getOwnedProject,
  getOwnedSprint,
  getOwnedTodo,
  getProjectAccess,
  getSprintAccess,
  getTodoAccess,
  projectRoleOf,
} from './access.service.js';

export { getOwnedProject, getOwnedSprint, getOwnedTodo };
import {
  type Project,
  type ProjectStatus,
  type ProjectWithStats,
  type Sprint,
  type SprintStats,
  type Todo,
  type TodoStatus,
  type User,
} from '../types/api.js';

export const now = () => new Date().toISOString();
export const today = () => new Date().toISOString().slice(0, 10);
export const addDays = (date: string, days: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

// ───────────── Read lookups (owner or group member; 404 outside the caller's scope) ─────────────

export function getProject(userId: string, projectId: string): ProjectRecord {
  return getProjectAccess(userId, projectId).project;
}

export function getSprint(userId: string, sprintId: string): { sprint: SprintRecord; project: ProjectRecord } {
  const { sprint, project } = getSprintAccess(userId, sprintId);
  return { sprint, project };
}

export function getTodo(userId: string, todoId: string): { todo: TodoRecord; project: ProjectRecord } {
  const { todo, project } = getTodoAccess(userId, todoId);
  return { todo, project };
}

/** A sprint id coming from a request body: must belong to the project and not be completed. */
export function assertOpenSprint(projectId: string, sprintId: string | null | undefined, field = 'sprintId') {
  if (sprintId == null) return;
  const sprint = db.data.sprints.find((s) => s.id === sprintId && s.projectId === projectId);
  if (!sprint) throw Object.assign(notFound('Sprint'), { details: [{ path: field, message: 'Sprint not found' }] });
  if (sprint.status === 'completed') throw conflict('You cannot add todos to a completed sprint.');
}

/** Todos of a completed sprint keep their status and sprint (they are history). */
export function assertMovable(todo: TodoRecord) {
  const sprint = todo.sprintId ? db.data.sprints.find((s) => s.id === todo.sprintId) : undefined;
  if (sprint?.status === 'completed') throw conflict(`${todo.key} belongs to a completed sprint and cannot be moved.`);
}

// ───────────── Ordering ─────────────
// A "list" is the backlog of a project (status ignored), or one status column of one sprint.

const sameList = (a: Pick<TodoRecord, 'projectId' | 'sprintId' | 'status'>) => (b: TodoRecord) =>
  b.projectId === a.projectId && b.sprintId === a.sprintId && (a.sprintId === null || b.status === a.status);

export function listOf(where: Pick<TodoRecord, 'projectId' | 'sprintId' | 'status'>, exceptId?: string): TodoRecord[] {
  return db.data.todos.filter((t) => t.id !== exceptId && sameList(where)(t)).sort(byOrder);
}

export const byOrder = (a: TodoRecord, b: TodoRecord) => a.order - b.order || a.createdAt.localeCompare(b.createdAt);

/** Rewrites `order` as 0..n-1 following the array order. Call inside db.write. */
export function renumber(list: TodoRecord[]) {
  list.forEach((t, i) => (t.order = i));
}

export function nextOrder(where: Pick<TodoRecord, 'projectId' | 'sprintId' | 'status'>): number {
  const list = listOf(where);
  return list.length ? list[list.length - 1]!.order + 1 : 0;
}

/** Sets status and keeps completedAt in sync with the project's done columns. */
export function applyStatus(todo: TodoRecord, status: TodoStatus) {
  const project = db.data.projects.find((p) => p.id === todo.projectId);
  const done = project ? isDoneStatus(project, status) : status === 'done';
  if (done && !todo.completedAt) todo.completedAt = now();
  if (!done) todo.completedAt = null;
  todo.status = status;
}

/** Moves a todo to (sprintId, status) at `position`, renumbering both lists. Call inside db.write. */
export function moveTodo(todo: TodoRecord, target: { sprintId: string | null; status: TodoStatus; position: number }) {
  const from = listOf(todo, todo.id);
  renumber(from);
  todo.sprintId = target.sprintId;
  applyStatus(todo, target.status);
  const to = listOf(todo, todo.id);
  const position = Math.max(0, Math.min(target.position, to.length));
  to.splice(position, 0, todo);
  renumber(to);
  todo.updatedAt = now();
}

// ───────────── Sprint stats ─────────────

export function statsFor(todos: TodoRecord[]): SprintStats {
  const project = todos[0] ? db.data.projects.find((p) => p.id === todos[0]!.projectId) : undefined;
  const doneIds = new Set(
    (project?.statuses ?? [{ id: 'done', done: true }]).filter((status) => status.done).map((s) => s.id),
  );
  const byStatus: Record<TodoStatus, number> = {};
  let totalPoints = 0;
  let donePoints = 0;
  let doneTodos = 0;
  for (const t of todos) {
    byStatus[t.status] = (byStatus[t.status] ?? 0) + 1;
    totalPoints += t.storyPoints ?? 0;
    if (doneIds.has(t.status)) {
      doneTodos += 1;
      donePoints += t.storyPoints ?? 0;
    }
  }
  return { totalTodos: todos.length, doneTodos, totalPoints, donePoints, byStatus };
}

/** The project's statuses in display order. */
export function projectStatuses(project: ProjectRecord): ProjectStatus[] {
  return [...project.statuses].sort((a, b) => a.order - b.order);
}

/** The status a new todo lands in when the client does not send one. */
export function defaultStatusId(project: ProjectRecord): string {
  return projectStatuses(project)[0]?.id ?? 'todo';
}

/** Board rank used when sorting todos by their column. */
export function statusRanks(project: ProjectRecord): Record<string, number> {
  return Object.fromEntries(projectStatuses(project).map((status, index) => [status.id, index]));
}

/** True when `statusId` belongs to the project. */
export function hasStatus(project: ProjectRecord, statusId: string): boolean {
  return project.statuses.some((status) => status.id === statusId);
}

/** True when the status counts as done (and therefore completes todos). */
export function isDoneStatus(project: ProjectRecord, statusId: string): boolean {
  return project.statuses.some((status) => status.id === statusId && status.done);
}

export const todosOfSprint = (sprintId: string) => db.data.todos.filter((t) => t.sprintId === sprintId).sort(byOrder);

export function activeSprintOf(projectId: string): SprintRecord | undefined {
  return db.data.sprints.find((s) => s.projectId === projectId && s.status === 'active');
}

const STATUS_RANK = { active: 0, planned: 1, completed: 2 } as const;
export function sortSprints(sprints: SprintRecord[]): SprintRecord[] {
  return [...sprints].sort((a, b) => {
    const rank = STATUS_RANK[a.status] - STATUS_RANK[b.status];
    if (rank) return rank;
    if (a.status === 'completed') return (b.completedAt ?? '').localeCompare(a.completedAt ?? '');
    return a.createdAt.localeCompare(b.createdAt);
  });
}

// ───────────── Serializers ─────────────

export const toUser = (u: UserRecord): User => ({ id: u.id, name: u.name, email: u.email, createdAt: u.createdAt });

export const toProject = (p: ProjectRecord): Project => ({
  id: p.id,
  name: p.name,
  key: p.key,
  description: p.description,
  background: p.background ?? null,
  icon: p.icon ?? 'layers',
  statuses: [...(p.statuses ?? [])].sort((a, b) => a.order - b.order),
  groupId: p.groupId ?? null,
  createdAt: p.createdAt,
  updatedAt: p.updatedAt,
});

export function toProjectWithStats(p: ProjectRecord, viewerId: string): ProjectWithStats {
  const todos = db.data.todos.filter((t) => t.projectId === p.id);
  const active = activeSprintOf(p.id);
  const access = projectRoleOf(p, viewerId);
  if (!access) throw notFound('Project');
  const group = p.groupId ? db.data.groups.find((g) => g.id === p.groupId) : undefined;
  return {
    ...toProject(p),
    stats: {
      backlogCount: todos.filter((t) => t.sprintId === null).length,
      totalTodos: todos.length,
      activeSprint: active ? { id: active.id, name: active.name } : null,
    },
    group: group
      ? {
          id: group.id,
          name: group.name,
          memberCount: 1 + db.data.memberships.filter((m) => m.groupId === group.id).length,
        }
      : null,
    access,
  };
}

export const toTodo = (t: TodoRecord): Todo => ({
  ...t,
  labels: [...t.labels],
  subtasks: (t.subtasks ?? []).map((subtask) => ({ ...subtask })),
});

export const toSprint = (s: SprintRecord): Sprint => ({
  id: s.id,
  projectId: s.projectId,
  name: s.name,
  goal: s.goal,
  startDate: s.startDate,
  endDate: s.endDate,
  status: s.status,
  startedAt: s.startedAt,
  completedAt: s.completedAt,
  completedStats: s.completedStats,
  summary: s.summary,
  stats: statsFor(todosOfSprint(s.id)),
  createdAt: s.createdAt,
  updatedAt: s.updatedAt,
});
