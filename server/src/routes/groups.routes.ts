import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { db, type GroupRecord } from '../db/store.js';
import { AppError, badRequest, notFound } from '../lib/errors.js';
import { currentUser } from '../middleware/auth.js';
import { parse } from '../middleware/validate.js';
import { evictGroup, evictUserFromGroup } from '../realtime/presence.js';
import { getGroup, getOwnedGroup, groupProjects, groupRoleOf } from '../services/access.service.js';
import { now, toProjectWithStats } from '../services/board.service.js';
import { inviteMember, memberList, ownerOf, removeMember } from '../services/group.service.js';
import type {
  Group,
  GroupListResponse,
  GroupMemberListResponse,
  GroupMemberResponse,
  GroupProjectsResponse,
  GroupResponse,
} from '../types/api.js';

/** Mounted at /api/groups. */
export const groupsRouter = Router();

const nameSchema = z.string().trim().min(1, 'Name is required').max(80);
const descriptionSchema = z.string().trim().max(500);

const createSchema = z.object({
  name: nameSchema,
  description: descriptionSchema.default(''),
});

const updateSchema = z
  .object({
    name: nameSchema,
    description: descriptionSchema,
  })
  .partial();

const addMemberSchema = z.object({
  email: z.email('Enter a valid email address').trim().toLowerCase(),
});

function toGroup(group: GroupRecord, viewerId: string): Group {
  const role = groupRoleOf(group, viewerId);
  if (!role) throw notFound('Group');
  return {
    id: group.id,
    name: group.name,
    description: group.description,
    ownerId: group.ownerId,
    ownerName: ownerOf(group)?.name ?? 'Unknown user',
    role,
    memberCount: 1 + db.data.memberships.filter((item) => item.groupId === group.id).length,
    projectCount: groupProjects(group.id).length,
    auto: group.auto === true,
    createdAt: group.createdAt,
    updatedAt: group.updatedAt,
  };
}

/** Groups the caller owns or belongs to, most recently updated first. */
groupsRouter.get('/', (req, res) => {
  const user = currentUser(req);
  const groups = db.data.groups
    .filter((group) => groupRoleOf(group, user.id) !== null)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((group) => toGroup(group, user.id));
  res.json({ groups } satisfies GroupListResponse);
});

groupsRouter.post('/', (req, res) => {
  const user = currentUser(req);
  const body = parse(createSchema, req.body);
  const group: GroupRecord = {
    id: randomUUID(),
    name: body.name,
    description: body.description,
    ownerId: user.id,
    createdAt: now(),
    updatedAt: now(),
  };
  db.write((data) => data.groups.push(group));
  res.status(201).json({ group: toGroup(group, user.id) } satisfies GroupResponse);
});

groupsRouter.get('/:groupId', (req, res) => {
  const user = currentUser(req);
  const { group } = getGroup(user.id, req.params.groupId);
  res.json({ group: toGroup(group, user.id) } satisfies GroupResponse);
});

groupsRouter.patch('/:groupId', (req, res) => {
  const user = currentUser(req);
  const group = getOwnedGroup(user.id, req.params.groupId);
  if (group.auto) throw badRequest('This group belongs to a project. Rename the project instead.');
  const body = parse(updateSchema, req.body);
  db.write(() => Object.assign(group, body, { updatedAt: now() }));
  res.json({ group: toGroup(group, user.id) } satisfies GroupResponse);
});

/** Deletes the group and every project, sprint and todo inside it. */
groupsRouter.delete('/:groupId', (req, res) => {
  const user = currentUser(req);
  const group = getOwnedGroup(user.id, req.params.groupId);
  if (group.auto) throw badRequest('This group belongs to a project. Delete the project instead.');
  evictGroup(group.id);
  db.write((data) => {
    const projectIds = new Set(
      data.projects.filter((project) => project.groupId === group.id).map((project) => project.id),
    );
    data.projects = data.projects.filter((project) => project.groupId !== group.id);
    data.sprints = data.sprints.filter((sprint) => !projectIds.has(sprint.projectId));
    data.todos = data.todos.filter((todo) => !projectIds.has(todo.projectId));
    data.memberships = data.memberships.filter((membership) => membership.groupId !== group.id);
    data.groups = data.groups.filter((item) => item.id !== group.id);
  });
  res.status(204).end();
});

// ───────────────────────────── Members ─────────────────────────────

groupsRouter.get('/:groupId/members', (req, res) => {
  const user = currentUser(req);
  const { group } = getGroup(user.id, req.params.groupId);
  res.json({ members: memberList(group) } satisfies GroupMemberListResponse);
});

groupsRouter.post('/:groupId/members', (req, res) => {
  const user = currentUser(req);
  const group = getOwnedGroup(user.id, req.params.groupId);
  const body = parse(addMemberSchema, req.body);
  const member = inviteMember(group, body.email);
  res.status(201).json({ member } satisfies GroupMemberResponse);
});

groupsRouter.delete('/:groupId/members/:userId', (req, res) => {
  const user = currentUser(req);
  const group = getOwnedGroup(user.id, req.params.groupId);
  const { userId } = req.params;
  removeMember(group, userId);
  evictUserFromGroup(group.id, userId);
  res.status(204).end();
});

/** A member leaves the group; the owner must delete it instead. */
groupsRouter.post('/:groupId/leave', (req, res) => {
  const user = currentUser(req);
  const { group, role } = getGroup(user.id, req.params.groupId);
  if (role === 'owner') {
    throw new AppError(409, 'CONFLICT', 'The group owner cannot leave. Delete the group instead.');
  }
  db.write((data) => {
    data.memberships = data.memberships.filter(
      (item) => !(item.groupId === group.id && item.userId === user.id),
    );
    group.updatedAt = now();
  });
  evictUserFromGroup(group.id, user.id);
  res.status(204).end();
});

// ───────────────────────────── Projects ─────────────────────────────

groupsRouter.get('/:groupId/projects', (req, res) => {
  const user = currentUser(req);
  const { group } = getGroup(user.id, req.params.groupId);
  const projects = groupProjects(group.id)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((project) => toProjectWithStats(project, user.id));
  res.json({ projects } satisfies GroupProjectsResponse);
});
