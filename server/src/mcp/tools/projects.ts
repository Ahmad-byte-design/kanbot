import { randomUUID } from 'node:crypto';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { db, type GroupRecord, type ProjectRecord } from '../../db/store.js';
import { badRequest, conflict } from '../../lib/errors.js';
import { getOwnedGroup, projectsVisibleTo } from '../../services/access.service.js';
import { getOwnedProject, getProject, now, toProjectWithStats } from '../../services/board.service.js';
import { newGroup } from '../../services/group.service.js';
import { DEFAULT_PROJECT_STATUSES, type ProjectStatus } from '../../types/api.js';
import { resolveActingUser, toActingUserRef } from '../utils/context.js';
import { withReadTransaction, withWriteTransaction } from '../utils/data.js';
import { ok, runTool } from '../utils/result.js';
import {
  createProjectInput,
  deleteProjectInput,
  deleteProjectOutput,
  getProjectInput,
  listProjectsInput,
  listProjectsOutput,
  projectOutput,
  updateProjectInput,
} from '../utils/validation.js';

type CreateProjectArgs = z.infer<typeof createProjectInput>;
type UpdateProjectArgs = z.infer<typeof updateProjectInput>;

// ── Project key helpers (kept identical to routes/projects.routes.ts) ────────

/** "Mobile App Redesign" → "MAR", "Kanbot" → "KAN". */
function keyFromName(name: string): string {
  const words = name.toUpperCase().replace(/[^A-Z ]/g, ' ').split(/\s+/).filter(Boolean);
  const key = words.length > 1 ? words.map((w) => w[0]).join('').slice(0, 4) : (words[0] ?? '').slice(0, 3);
  return key.length >= 2 ? key : 'PRJ';
}

/** Keys are unique among a user's personal projects, and separately within a group. */
function isKeyTaken(userId: string, groupId: string | null, key: string, exceptId?: string) {
  return db.data.projects.some(
    (project) =>
      project.id !== exceptId &&
      project.key === key &&
      (groupId === null
        ? project.groupId === null && project.userId === userId
        : project.groupId === groupId),
  );
}

/** Auto groups are private to one project, so keys stay unique per owner. */
function isKeyTakenByOwner(userId: string, key: string, exceptId?: string) {
  return db.data.projects.some(
    (project) => project.id !== exceptId && project.key === key && project.userId === userId,
  );
}

function assertUniqueKey(userId: string, groupId: string | null, key: string, exceptId?: string) {
  if (!isKeyTaken(userId, groupId, key, exceptId)) return;
  const message =
    groupId === null
      ? `You already have a project with the key "${key}".`
      : `This group already has a project with the key "${key}".`;
  throw Object.assign(conflict(message), {
    details: [{ path: 'key', message: 'This key is already used by another project' }],
  });
}

function assertUniqueKeyByOwner(userId: string, key: string, exceptId?: string) {
  if (!isKeyTakenByOwner(userId, key, exceptId)) return;
  throw Object.assign(conflict(`You already have a project with the key "${key}".`), {
    details: [{ path: 'key', message: 'This key is already used by another project' }],
  });
}

function assertProjectKey(project: ProjectRecord, key: string, group?: GroupRecord | null) {
  if (!group || group.auto) assertUniqueKeyByOwner(project.userId, key, project.id);
  else assertUniqueKey(project.userId, group.id, key, project.id);
}

function defaultStatuses(): ProjectStatus[] {
  return DEFAULT_PROJECT_STATUSES.map((status) => ({ ...status }));
}

// ── Domain operations ───────────────────────────────────────────────────────

function createProject(userId: string, body: CreateProjectArgs): ProjectRecord {
  const requestedGroup = body.groupId ? getOwnedGroup(userId, body.groupId) : null;
  if (requestedGroup?.auto) {
    throw badRequest('This group belongs to a single project. Add a member to that project instead.');
  }

  // Every project gets a backing group, matching the REST API. A legacy
  // `groupId` joins an existing group; otherwise a private auto group is made.
  const group = requestedGroup ?? newGroup(userId, body.name, true);
  const autoGroup = requestedGroup ? null : group;
  const keyTaken = (value: string) =>
    group.auto ? isKeyTakenByOwner(userId, value) : isKeyTaken(userId, group.id, value);

  let key = body.key ?? keyFromName(body.name);
  if (!body.key) {
    const base = key;
    for (let i = 0; keyTaken(key); i++) {
      key = (base + String.fromCharCode(65 + i)).slice(0, 6);
    }
  }
  if (group.auto) assertUniqueKeyByOwner(userId, key);
  else assertUniqueKey(userId, group.id, key);

  const timestamp = now();
  const project: ProjectRecord = {
    id: randomUUID(),
    userId,
    groupId: group.id,
    name: body.name,
    key,
    description: body.description,
    background: body.background,
    icon: body.icon,
    statuses: defaultStatuses(),
    nextTodoNumber: 1,
    nextSprintNumber: 1,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  db.write((data) => {
    if (autoGroup) data.groups.push(autoGroup);
    data.projects.push(project);
  });
  return project;
}

function updateProject(userId: string, projectId: string, body: UpdateProjectArgs): ProjectRecord {
  const project = getOwnedProject(userId, projectId);
  const group = project.groupId ? db.data.groups.find((item) => item.id === project.groupId) : undefined;
  if (body.key) assertProjectKey(project, body.key, group);

  const { projectId: _ignored, ...fields } = body;
  db.write(() => {
    Object.assign(project, fields, { updatedAt: now() });
    // An auto group is this project's sharing container; keep its name in step.
    if (group?.auto && body.name) Object.assign(group, { name: body.name, updatedAt: now() });
    // Existing todo keys keep their old prefix — keys never change.
  });
  return project;
}

interface DeleteProjectResult {
  id: string;
  name: string;
  key: string;
  deletedTodos: number;
  deletedSprints: number;
  removedAutoGroup: boolean;
}

function deleteProject(userId: string, projectId: string): DeleteProjectResult {
  const project = getOwnedProject(userId, projectId);
  const group = project.groupId ? db.data.groups.find((item) => item.id === project.groupId) : undefined;
  // Auto groups exist only for their project; explicit groups outlive them.
  const removeGroup =
    group?.auto === true &&
    !db.data.projects.some((item) => item.id !== project.id && item.groupId === group.id);

  const result: DeleteProjectResult = {
    id: project.id,
    name: project.name,
    key: project.key,
    deletedTodos: db.data.todos.filter((todo) => todo.projectId === project.id).length,
    deletedSprints: db.data.sprints.filter((sprint) => sprint.projectId === project.id).length,
    removedAutoGroup: removeGroup,
  };

  db.write((data) => {
    data.projects = data.projects.filter((item) => item.id !== project.id);
    data.sprints = data.sprints.filter((item) => item.projectId !== project.id);
    data.todos = data.todos.filter((item) => item.projectId !== project.id);
    if (removeGroup && group) {
      data.groups = data.groups.filter((item) => item.id !== group.id);
      data.memberships = data.memberships.filter((item) => item.groupId !== group.id);
    }
  });
  return result;
}

// ── Tool registration ───────────────────────────────────────────────────────

export function registerProjectTools(server: McpServer): void {
  server.registerTool(
    'list_projects',
    {
      title: 'List projects',
      description:
        'Return every Kanbot project the configured user can see, newest updated first, including todo counts, the active sprint and the user\'s access level.',
      inputSchema: listProjectsInput,
      outputSchema: listProjectsOutput,
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async () =>
      runTool('list_projects', () =>
        withReadTransaction(() => {
          const user = resolveActingUser();
          const projects = projectsVisibleTo(user.id)
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
            .map((project) => toProjectWithStats(project, user.id));
          return ok(
            { actingUser: toActingUserRef(user), count: projects.length, projects },
            `Found ${projects.length} project${projects.length === 1 ? '' : 's'} for ${user.email}.`,
          );
        }),
      ),
  );

  server.registerTool(
    'get_project',
    {
      title: 'Get project',
      description: 'Return one Kanbot project by id, including its board statuses, stats, group and access level.',
      inputSchema: getProjectInput,
      outputSchema: projectOutput,
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async ({ projectId }) =>
      runTool('get_project', () =>
        withReadTransaction(() => {
          const user = resolveActingUser();
          const project = getProject(user.id, projectId);
          return ok(
            { actingUser: toActingUserRef(user), project: toProjectWithStats(project, user.id) },
            `Project "${project.name}" (${project.key}).`,
          );
        }),
      ),
  );

  server.registerTool(
    'create_project',
    {
      title: 'Create project',
      description:
        'Create a Kanbot project. Omit key to generate one from the name. The project starts with the standard To do / In progress / In review / Done columns.',
      inputSchema: createProjectInput,
      outputSchema: projectOutput,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    },
    async (args) =>
      runTool('create_project', () =>
        withWriteTransaction(() => {
          const user = resolveActingUser();
          const project = createProject(user.id, args);
          return ok(
            { actingUser: toActingUserRef(user), project: toProjectWithStats(project, user.id) },
            `Created project "${project.name}" with key ${project.key}.`,
          );
        }),
      ),
  );

  server.registerTool(
    'update_project',
    {
      title: 'Update project',
      description:
        'Update a project\'s name, key, description, background or icon. Only the provided fields change. Todo keys keep their original prefix.',
      inputSchema: updateProjectInput,
      outputSchema: projectOutput,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    },
    async ({ projectId, ...fields }) =>
      runTool('update_project', () =>
        withWriteTransaction(() => {
          const user = resolveActingUser();
          const project = updateProject(user.id, projectId, { projectId, ...fields });
          return ok(
            { actingUser: toActingUserRef(user), project: toProjectWithStats(project, user.id) },
            `Updated project "${project.name}".`,
          );
        }),
      ),
  );

  server.registerTool(
    'delete_project',
    {
      title: 'Delete project',
      description:
        'Permanently delete a project and every todo and sprint that belongs to it. Requires confirm=true. This cannot be undone.',
      inputSchema: deleteProjectInput,
      outputSchema: deleteProjectOutput,
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false },
    },
    async ({ projectId }) =>
      runTool('delete_project', () =>
        withWriteTransaction(() => {
          const user = resolveActingUser();
          const deleted = deleteProject(user.id, projectId);
          return ok(
            { actingUser: toActingUserRef(user), deleted },
            `Deleted project "${deleted.name}" (${deleted.key}) with ${deleted.deletedTodos} todo(s) and ${deleted.deletedSprints} sprint(s).`,
          );
        }),
      ),
  );
}
