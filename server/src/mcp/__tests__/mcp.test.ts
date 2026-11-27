/**
 * End-to-end tests for the local Kanbot MCP server.
 *
 * They use a throwaway database file (never ./data/db.json) and the official
 * MCP client over an in-memory transport, so the real JSON-RPC layer and zod
 * argument validation are exercised.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import type { Data } from '../../db/store.js';
import type { ProjectStatus } from '../../types/api.js';

const dir = mkdtempSync(join(tmpdir(), 'kanbot-mcp-test-'));
const dbFile = join(dir, 'db.json');
process.env.DATA_FILE = dbFile;
process.env.NODE_ENV = 'test';
process.env.KANBOT_MCP_USER_EMAIL = 'owner@test.dev';

const OWNER_EMAIL = 'owner@test.dev';
const MEMBER_EMAIL = 'member@test.dev';
const OWNER_ID = randomUUID();
const MEMBER_ID = randomUUID();
const GROUP_ID = randomUUID();
const PROJECT_ID = randomUUID();
const GROUP_PROJECT_ID = randomUUID();
const TODO_ID = randomUUID();
const GROUP_TODO_ID = randomUUID();

const DEFAULT_STATUSES: ProjectStatus[] = [
  { id: 'todo', name: 'To do', color: 'slate', done: false, order: 0 },
  { id: 'in_progress', name: 'In progress', color: 'blue', done: false, order: 1 },
  { id: 'in_review', name: 'In review', color: 'violet', done: false, order: 2 },
  { id: 'done', name: 'Done', color: 'green', done: true, order: 3 },
];

const at = '2026-01-01T00:00:00.000Z';

const fixture: Data = {
  users: [
    { id: OWNER_ID, name: 'Owner', email: OWNER_EMAIL, passwordHash: 'not-a-real-hash', createdAt: at },
    { id: MEMBER_ID, name: 'Member', email: MEMBER_EMAIL, passwordHash: 'not-a-real-hash', createdAt: at },
  ],
  groups: [
    { id: GROUP_ID, name: 'Shared', description: '', ownerId: OWNER_ID, createdAt: at, updatedAt: at },
  ],
  memberships: [{ groupId: GROUP_ID, userId: MEMBER_ID, role: 'member' as const, addedAt: at }],
  projects: [
    {
      id: PROJECT_ID,
      userId: OWNER_ID,
      groupId: null,
      name: 'Test Project',
      key: 'TST',
      description: 'Fixture project',
      background: null,
      icon: 'layers' as const,
      statuses: DEFAULT_STATUSES,
      nextTodoNumber: 2,
      nextSprintNumber: 1,
      createdAt: at,
      updatedAt: at,
    },
    {
      id: GROUP_PROJECT_ID,
      userId: OWNER_ID,
      groupId: GROUP_ID,
      name: 'Shared Project',
      key: 'SHR',
      description: '',
      background: null,
      icon: 'rocket' as const,
      statuses: DEFAULT_STATUSES,
      nextTodoNumber: 2,
      nextSprintNumber: 1,
      createdAt: at,
      updatedAt: at,
    },
  ],
  sprints: [],
  todos: [
    {
      id: TODO_ID,
      projectId: PROJECT_ID,
      sprintId: null,
      key: 'TST-1',
      title: 'Fixture todo',
      description: 'A fixture todo',
      type: 'task' as const,
      status: 'todo',
      priority: 'high' as const,
      storyPoints: 2,
      labels: ['fixture'],
      subtasks: [],
      dueDate: null,
      order: 0,
      createdAt: at,
      updatedAt: at,
      completedAt: null,
    },
    {
      id: GROUP_TODO_ID,
      projectId: GROUP_PROJECT_ID,
      sprintId: null,
      key: 'SHR-1',
      title: 'Shared fixture todo',
      description: '',
      type: 'bug' as const,
      status: 'todo',
      priority: 'medium' as const,
      storyPoints: null,
      labels: [],
      subtasks: [],
      dueDate: null,
      order: 0,
      createdAt: at,
      updatedAt: at,
      completedAt: null,
    },
  ],
};

const { db } = await import('../../db/store.js');
const { createMcpServer } = await import('../server.js');
const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
const { InMemoryTransport } = await import('@modelcontextprotocol/sdk/inMemory.js');

db.reset(fixture);
await db.flush();

const server = createMcpServer();
const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
await server.connect(serverTransport);
const client = new Client({ name: 'kanbot-mcp-test', version: '1.0.0' });
await client.connect(clientTransport);

interface ToolResult {
  content: Array<{ type: string; text?: string }>;
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

async function call(name: string, args: Record<string, unknown> = {}) {
  const result = (await client.callTool({ name, arguments: args })) as ToolResult;
  const text = (result.content ?? [])
    .filter((block) => block.type === 'text')
    .map((block) => block.text ?? '')
    .join('\n');
  return {
    isError: result.isError === true,
    text,
    data: (result.structuredContent ?? {}) as Record<string, any>,
  };
}

async function ok(name: string, args: Record<string, unknown> = {}) {
  const result = await call(name, args);
  assert.equal(result.isError, false, `${name} failed: ${result.text}`);
  return result.data;
}

async function fails(name: string, args: Record<string, unknown> = {}, expected?: RegExp) {
  const result = await call(name, args);
  assert.equal(result.isError, true, `${name} should have failed`);
  if (expected) assert.match(result.text, expected);
  return result;
}

before(async () => {
  // The suite's fixture is written before any tool call; this is a guard so a
  // future refactor cannot accidentally test against ./data/db.json.
  assert.equal(process.env.DATA_FILE, dbFile);
});

after(async () => {
  await client.close();
  await server.close();
});

describe('Kanbot MCP server', () => {
  it('advertises exactly the 10 project and todo tools', async () => {
    const { tools } = await client.listTools();
    const names = tools.map((tool) => tool.name).sort();
    assert.deepEqual(names, [
      'create_project',
      'create_todo',
      'delete_project',
      'delete_todo',
      'get_project',
      'get_todo',
      'list_projects',
      'list_todos',
      'update_project',
      'update_todo',
    ]);
    for (const tool of tools) assert.ok(tool.description && tool.description.length > 20, `${tool.name} needs a description`);
    for (const tool of tools) assert.equal(tool.outputSchema?.type, 'object', `${tool.name} needs an output schema`);
  });

  it('lists and reads the fixture projects', async () => {
    const data = await ok('list_projects');
    assert.equal(data.actingUser.email, OWNER_EMAIL);
    assert.equal(data.count, 2);
    assert.deepEqual(
      data.projects.map((project: { key: string }) => project.key).sort(),
      ['SHR', 'TST'],
    );

    const project = (await ok('get_project', { projectId: PROJECT_ID })).project;
    assert.equal(project.name, 'Test Project');
    assert.equal(project.access, 'owner');
    assert.equal(project.stats.totalTodos, 1);
    assert.ok(Array.isArray(project.statuses) && project.statuses.length === 4);
  });

  it('rejects invalid and missing project ids', async () => {
    await fails('get_project', { projectId: 'not-a-uuid' }, /validation|uuid/i);
    await fails('get_project', { projectId: randomUUID() }, /NOT_FOUND/);
    await fails('get_project', {}, /validation|required/i);
    await fails('list_projects', { projectId: PROJECT_ID }, /validation|unrecognized/i);
  });

  it('runs the project CRUD lifecycle', async () => {
    const created = (
      await ok('create_project', { name: 'MCP Project', description: 'Created by the MCP test' })
    ).project;
    assert.equal(created.key, 'MP');
    assert.equal(created.name, 'MCP Project');
    assert.equal(created.description, 'Created by the MCP test');
    assert.equal(created.statuses.length, 4);
    assert.equal(created.stats.totalTodos, 0);
    assert.equal(typeof created.groupId, 'string');

    const read = (await ok('get_project', { projectId: created.id })).project;
    assert.equal(read.id, created.id);

    const updated = (
      await ok('update_project', {
        projectId: created.id,
        name: 'MCP Renamed',
        description: 'Updated by the MCP test',
      })
    ).project;
    assert.equal(updated.name, 'MCP Renamed');
    assert.equal(updated.description, 'Updated by the MCP test');
    // Fields that were not sent are preserved.
    assert.equal(updated.key, created.key);
    assert.equal(updated.icon, 'layers');

    await fails('update_project', { projectId: created.id, key: 'TST' }, /CONFLICT/);
    await fails('update_project', { projectId: created.id }, /at least one field/i);
    await fails('update_project', { projectId: created.id, icon: 'not-an-icon' }, /validation|invalid/i);
    await fails('create_project', { name: '' }, /validation|required|too small/i);

    // Destructive operations need explicit confirmation.
    await fails('delete_project', { projectId: created.id }, /confirm|literal|required/i);
    await fails('delete_project', { projectId: created.id, confirm: false }, /confirm|literal|invalid/i);

    const deleted = (await ok('delete_project', { projectId: created.id, confirm: true })).deleted;
    assert.equal(deleted.id, created.id);
    assert.equal(deleted.deletedTodos, 0);
    assert.equal(deleted.removedAutoGroup, true);
    assert.equal(db.data.groups.some((group) => group.id === created.groupId), false);
    await fails('get_project', { projectId: created.id }, /NOT_FOUND/);
  });

  it('runs the todo CRUD lifecycle', async () => {
    const before = await ok('list_todos', { projectId: PROJECT_ID });
    assert.equal(before.count, 1);
    assert.equal(before.todos[0].key, 'TST-1');

    const read = (await ok('get_todo', { todoId: TODO_ID })).todo;
    assert.equal(read.title, 'Fixture todo');

    const created = (
      await ok('create_todo', {
        projectId: PROJECT_ID,
        title: 'MCP todo',
        description: 'Created by the MCP test',
        priority: 'high',
        storyPoints: 3,
        labels: ['mcp'],
        dueDate: '2026-12-31',
        subtasks: [{ title: 'First step' }],
      })
    ).todo;
    assert.match(created.key, /^TST-\d+$/);
    assert.notEqual(created.key, 'TST-1');
    assert.equal(created.status, 'todo');
    assert.equal(created.sprintId, null);
    assert.equal(created.storyPoints, 3);
    assert.deepEqual(created.labels, ['mcp']);
    assert.equal(created.subtasks.length, 1);
    assert.equal(created.subtasks[0].done, false);

    const fetched = (await ok('get_todo', { todoId: created.id })).todo;
    assert.equal(fetched.title, 'MCP todo');

    const updated = (
      await ok('update_todo', {
        todoId: created.id,
        title: 'MCP todo updated',
        status: 'in_progress',
        storyPoints: 5,
        subtasks: [{ title: 'First step', done: true }],
      })
    ).todo;
    assert.equal(updated.title, 'MCP todo updated');
    assert.equal(updated.status, 'in_progress');
    assert.equal(updated.storyPoints, 5);
    assert.equal(updated.completedAt, null);
    assert.equal(updated.subtasks[0].done, true);
    // The subtask keeps its stable id across updates.
    assert.equal(updated.subtasks[0].id, created.subtasks[0].id);

    const filtered = await ok('list_todos', { projectId: PROJECT_ID, status: 'in_progress' });
    assert.equal(filtered.count, 1);
    assert.equal(filtered.todos[0].id, created.id);

    await fails('delete_todo', { todoId: created.id }, /confirm|literal|required/i);
    const deleted = (await ok('delete_todo', { todoId: created.id, confirm: true })).deleted;
    assert.equal(deleted.key, created.key);
    await fails('get_todo', { todoId: created.id }, /NOT_FOUND/);

    const after = await ok('list_todos', { projectId: PROJECT_ID });
    assert.equal(after.count, 1);
  });

  it('validates todo input and relationships', async () => {
    await fails('create_todo', { projectId: PROJECT_ID }, /validation|title|required/i);
    await fails('create_todo', { projectId: PROJECT_ID, title: 'x', storyPoints: 4 }, /story points/i);
    await fails('create_todo', { projectId: PROJECT_ID, title: 'x', storyPoints: 'five' }, /validation|number/i);
    await fails('create_todo', { projectId: PROJECT_ID, title: 'x', priority: 'critical' }, /validation|invalid/i);
    await fails('create_todo', { projectId: randomUUID(), title: 'x' }, /NOT_FOUND/);
    await fails('create_todo', { projectId: PROJECT_ID, title: 'x', status: 'nope' }, /status/i);
    await fails('create_todo', { projectId: PROJECT_ID, title: 'x', sprintId: randomUUID() }, /Sprint not found/i);
    await fails('update_todo', { todoId: randomUUID(), title: 'x' }, /NOT_FOUND/);
    await fails('update_todo', { todoId: TODO_ID }, /at least one field/i);
    await fails('get_todo', { todoId: 'not-a-uuid' }, /validation|uuid/i);
  });

  it('filters todos by project, status, type and search', async () => {
    const all = await ok('list_todos');
    assert.ok(all.count >= 2);
    assert.ok(all.todos.some((todo: { projectId: string }) => todo.projectId === GROUP_PROJECT_ID));

    const shared = await ok('list_todos', { projectId: GROUP_PROJECT_ID });
    assert.equal(shared.count, 1);
    assert.equal(shared.todos[0].id, GROUP_TODO_ID);

    const bugs = await ok('list_todos', { projectId: GROUP_PROJECT_ID, type: 'bug' });
    assert.equal(bugs.count, 1);

    const search = await ok('list_todos', { projectId: PROJECT_ID, search: 'FIXTURE' });
    assert.equal(search.count, 1);
    assert.equal(search.todos[0].id, TODO_ID);

    const backlog = await ok('list_todos', { projectId: PROJECT_ID, sprintId: 'backlog' });
    assert.equal(backlog.count, 1);

    const none = await ok('list_todos', { projectId: PROJECT_ID, sprintId: randomUUID() });
    assert.equal(none.count, 0);

    await fails('list_todos', { projectId: randomUUID() }, /NOT_FOUND/);
  });

  it('keeps project and todo relationships intact when a project is deleted', async () => {
    const project = (
      await ok('create_project', { name: 'Cascade Project', key: 'CAS' })
    ).project;
    const first = (await ok('create_todo', { projectId: project.id, title: 'Cascade one' })).todo;
    const second = (await ok('create_todo', { projectId: project.id, title: 'Cascade two' })).todo;

    const deleted = (await ok('delete_project', { projectId: project.id, confirm: true })).deleted;
    assert.equal(deleted.deletedTodos, 2);
    assert.equal(deleted.deletedSprints, 0);

    await fails('get_project', { projectId: project.id }, /NOT_FOUND/);
    await fails('get_todo', { todoId: first.id }, /NOT_FOUND/);
    await fails('get_todo', { todoId: second.id }, /NOT_FOUND/);
    await fails('list_todos', { projectId: project.id }, /NOT_FOUND/);

    const remaining = await ok('list_todos');
    assert.equal(
      remaining.todos.some((todo: { id: string }) => todo.id === first.id || todo.id === second.id),
      false,
    );
  });

  it('serialises concurrent writes without losing todos or duplicating keys', async () => {
    const before = await ok('list_todos', { projectId: PROJECT_ID });
    const created = await Promise.all(
      Array.from({ length: 8 }, (_, index) =>
        ok('create_todo', { projectId: PROJECT_ID, title: `Concurrent ${index}` }),
      ),
    );
    const keys = created.map((entry) => entry.todo.key);
    assert.equal(new Set(keys).size, keys.length, 'todo keys must be unique');
    const after = await ok('list_todos', { projectId: PROJECT_ID });
    assert.equal(after.count, before.count + 8);

    const ids = created.map((entry) => entry.todo.id);
    await Promise.all(ids.map((id) => ok('delete_todo', { todoId: id, confirm: true })));
    const final = await ok('list_todos', { projectId: PROJECT_ID });
    assert.equal(final.count, before.count);
  });

  it('enforces owner-only writes while allowing group members to read', async () => {
    process.env.KANBOT_MCP_USER_EMAIL = MEMBER_EMAIL;
    try {
      const projects = await ok('list_projects');
      assert.equal(projects.actingUser.email, MEMBER_EMAIL);
      assert.deepEqual(
        projects.projects.map((project: { id: string }) => project.id),
        [GROUP_PROJECT_ID],
      );
      assert.equal(projects.projects[0].access, 'member');

      const todos = await ok('list_todos', { projectId: GROUP_PROJECT_ID });
      assert.equal(todos.count, 1);

      await fails('update_project', { projectId: GROUP_PROJECT_ID, name: 'Hack' }, /FORBIDDEN/);
      await fails('delete_project', { projectId: GROUP_PROJECT_ID, confirm: true }, /FORBIDDEN/);
      await fails('create_todo', { projectId: GROUP_PROJECT_ID, title: 'Nope' }, /FORBIDDEN/);
      await fails('update_todo', { todoId: GROUP_TODO_ID, title: 'Nope' }, /FORBIDDEN/);
      await fails('delete_todo', { todoId: GROUP_TODO_ID, confirm: true }, /FORBIDDEN/);
    } finally {
      process.env.KANBOT_MCP_USER_EMAIL = OWNER_EMAIL;
    }
  });

  it('reports a misconfigured acting user instead of exposing another account', async () => {
    process.env.KANBOT_MCP_USER_EMAIL = 'ghost@test.dev';
    try {
      await fails('list_projects', {}, /No Kanbot user has the email/);
    } finally {
      process.env.KANBOT_MCP_USER_EMAIL = OWNER_EMAIL;
    }
  });

  it('turns invalid JSON in the database into a readable tool error', async () => {
    await db.flush();
    const valid = readFileSync(dbFile, 'utf8');
    writeFileSync(dbFile, '{ this is not valid json');
    try {
      const result = await fails('list_projects', {}, /invalid JSON/);
      assert.match(result.text, /Cannot read the Kanbot database/);
    } finally {
      writeFileSync(dbFile, valid);
    }
    const recovered = await ok('list_projects');
    assert.equal(recovered.actingUser.email, OWNER_EMAIL);
  });

  it('turns database write failures into a tool error without crashing', async () => {
    const before = await ok('list_projects');
    const originalWrite = db.write;
    (db as unknown as { write: unknown }).write = () => {
      throw new Error('simulated disk failure');
    };
    try {
      const result = await fails('create_project', { name: 'Will Fail' });
      assert.match(result.text, /INTERNAL_ERROR/);
    } finally {
      (db as unknown as { write: unknown }).write = originalWrite;
    }
    const after = await ok('list_projects');
    assert.equal(after.count, before.count);
  });
});
