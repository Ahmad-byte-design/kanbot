/**
 * Authorization for groups, memberships and every nested project resource.
 *
 * Personal projects are visible only to their owner. Group projects are
 * visible to the Group Owner and to every member of that group. Read routes use
 * the `get*Access` helpers; mutating routes use the `get*Owned` helpers so a
 * Group Member can never perform an owner action, even by calling the API
 * directly.
 *
 * Missing resources and resources outside the caller's groups both return 404
 * so a user cannot probe for the existence of other people's data. An existing
 * project the caller can read but not mutate returns 403.
 */
import { db, type GroupRecord, type ProjectRecord, type SprintRecord, type TodoRecord } from '../db/store.js';
import { forbidden, notFound } from '../lib/errors.js';
import type { GroupRole } from '../types/api.js';

export interface GroupAccess {
  group: GroupRecord;
  role: GroupRole;
}

export interface ProjectAccess {
  project: ProjectRecord;
  access: GroupRole;
}

export interface SprintAccess extends ProjectAccess {
  sprint: SprintRecord;
}

export interface TodoAccess extends ProjectAccess {
  todo: TodoRecord;
}

/** The caller's role in a group, or null when they are not a member. */
export function groupRoleOf(group: GroupRecord | undefined, userId: string): GroupRole | null {
  if (!group) return null;
  if (group.ownerId === userId) return 'owner';
  const membership = db.data.memberships.find(
    (item) => item.groupId === group.id && item.userId === userId,
  );
  return membership ? 'member' : null;
}

/** The caller's effective role on a project, or null when they cannot see it. */
export function projectRoleOf(project: ProjectRecord | undefined, userId: string): GroupRole | null {
  if (!project) return null;
  if (project.groupId === null) return project.userId === userId ? 'owner' : null;
  const group = db.data.groups.find((item) => item.id === project.groupId);
  return groupRoleOf(group, userId);
}

/** A group the caller owns or belongs to. 404 when they are outside it. */
export function getGroup(userId: string, groupId: string): GroupAccess {
  const group = db.data.groups.find((item) => item.id === groupId);
  const role = groupRoleOf(group, userId);
  if (!group || !role) throw notFound('Group');
  return { group, role };
}

/** Owner-only group operations (edit, delete, manage members). */
export function getOwnedGroup(userId: string, groupId: string): GroupRecord {
  const { group, role } = getGroup(userId, groupId);
  if (role !== 'owner') throw forbidden('Only the group owner can do that.');
  return group;
}

/** A project the caller owns or can read through group membership. */
export function getProjectAccess(userId: string, projectId: string): ProjectAccess {
  const project = db.data.projects.find((item) => item.id === projectId);
  const access = projectRoleOf(project, userId);
  if (!project || !access) throw notFound('Project');
  return { project, access };
}

/** Owner-only project operations (edit, delete, statuses, todos, sprints, AI writes). */
export function getOwnedProject(userId: string, projectId: string): ProjectRecord {
  const { project, access } = getProjectAccess(userId, projectId);
  if (access !== 'owner') throw forbidden('Only the project owner can do that.');
  return project;
}

export function getSprintAccess(userId: string, sprintId: string): SprintAccess {
  const sprint = db.data.sprints.find((item) => item.id === sprintId);
  const project = sprint ? db.data.projects.find((item) => item.id === sprint.projectId) : undefined;
  const access = projectRoleOf(project, userId);
  if (!sprint || !project || !access) throw notFound('Sprint');
  return { sprint, project, access };
}

export function getOwnedSprint(userId: string, sprintId: string): SprintAccess {
  const result = getSprintAccess(userId, sprintId);
  if (result.access !== 'owner') throw forbidden('Only the project owner can do that.');
  return result;
}

export function getTodoAccess(userId: string, todoId: string): TodoAccess {
  const todo = db.data.todos.find((item) => item.id === todoId);
  const project = todo ? db.data.projects.find((item) => item.id === todo.projectId) : undefined;
  const access = projectRoleOf(project, userId);
  if (!todo || !project || !access) throw notFound('Todo');
  return { todo, project, access };
}

export function getOwnedTodo(userId: string, todoId: string): TodoAccess {
  const result = getTodoAccess(userId, todoId);
  if (result.access !== 'owner') throw forbidden('Only the project owner can do that.');
  return result;
}

/** Every project the caller can see: their personal ones plus their groups'. */
export function projectsVisibleTo(userId: string): ProjectRecord[] {
  const groupIds = new Set<string>();
  for (const group of db.data.groups) {
    if (groupRoleOf(group, userId)) groupIds.add(group.id);
  }
  return db.data.projects.filter(
    (project) =>
      (project.groupId === null && project.userId === userId) ||
      (project.groupId !== null && groupIds.has(project.groupId)),
  );
}

export function groupProjects(groupId: string): ProjectRecord[] {
  return db.data.projects.filter((project) => project.groupId === groupId);
}

/** Users who should be listed as members of a group: the owner first. */
export function groupMemberIds(group: GroupRecord): string[] {
  return [
    group.ownerId,
    ...db.data.memberships
      .filter((membership) => membership.groupId === group.id)
      .sort((a, b) => a.addedAt.localeCompare(b.addedAt))
      .map((membership) => membership.userId),
  ];
}
