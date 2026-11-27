/**
 * End-to-end check of every endpoint with the mock AI.
 * Uses a throwaway database file; does not touch ./data.   npm run smoke
 */
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.DATA_FILE = join(mkdtempSync(join(tmpdir(), 'kanbot-smoke-')), 'db.json');
process.env.NODE_ENV = 'test';
process.env.AI_API_KEY = ''; // always test the mock
const { createApp } = await import('../app.js');

const server = createApp().listen(0);
const base = `http://localhost:${(server.address() as AddressInfo).port}/api`;
let token = '';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function call(method: string, path: string, body?: unknown): Promise<{ status: number; json: any }> {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : null };
}

let passed = 0;
async function step(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ ${name}`);
    server.close();
    throw err;
  }
}

let projectId = '';
let sprintId = '';
let nextSprintId = '';
const ids: string[] = [];
let saraToken = '';
let mayaToken = '';
let mayaId = '';
let groupId = '';
let groupProjectId = '';
let groupTodoId = '';

console.log('Kanbot API smoke test');

await step('health', async () => {
  const r = await call('GET', '/health');
  assert.equal(r.status, 200);
  assert.equal(r.json.status, 'ok');
});

await step('auth: guard, register, duplicate, login, me', async () => {
  assert.equal((await call('GET', '/projects')).status, 401);
  const bad = await call('POST', '/auth/register', { name: '', email: 'nope', password: '123' });
  assert.equal(bad.status, 400);
  assert.equal(bad.json.error.code, 'VALIDATION_ERROR');
  assert.ok(bad.json.error.details.some((d: { path: string }) => d.path === 'email'));
  const reg = await call('POST', '/auth/register', { name: 'Sara', email: 'Sara@Test.dev', password: 'password123' });
  assert.equal(reg.status, 201);
  assert.equal(reg.json.user.email, 'sara@test.dev');
  assert.equal((await call('POST', '/auth/register', { name: 'S', email: 'sara@test.dev', password: 'password123' })).status, 409);
  assert.equal((await call('POST', '/auth/login', { email: 'sara@test.dev', password: 'wrong-password' })).status, 401);
  const login = await call('POST', '/auth/login', { email: 'sara@test.dev', password: 'password123' });
  assert.equal(login.status, 200);
  token = login.json.token;
  saraToken = token;
  assert.equal((await call('GET', '/auth/me')).json.user.name, 'Sara');
});

await step('projects: create (auto key), list, update, unique key', async () => {
  const r = await call('POST', '/projects', { name: 'Mobile App Redesign' });
  assert.equal(r.status, 201);
  assert.equal(r.json.project.key, 'MAR');
  projectId = r.json.project.id;
  const second = await call('POST', '/projects', { name: 'Other', key: 'oth' });
  assert.equal(second.json.project.key, 'OTH');
  assert.equal((await call('PATCH', `/projects/${second.json.project.id}`, { key: 'MAR' })).status, 409);
  assert.equal((await call('GET', '/projects')).json.projects.length, 2);
  const upd = await call('PATCH', `/projects/${projectId}`, { description: 'New look' });
  assert.equal(upd.json.project.description, 'New look');
  assert.equal((await call('DELETE', `/projects/${second.json.project.id}`)).status, 204);
});

await step('todos: create, bulk, validation, list + filters', async () => {
  const one = await call('POST', `/projects/${projectId}/todos`, { title: 'Login screen', priority: 'high', storyPoints: 3 });
  assert.equal(one.status, 201);
  assert.equal(one.json.todo.key, 'MAR-1');
  assert.equal(one.json.todo.sprintId, null);
  ids.push(one.json.todo.id);
  assert.equal((await call('POST', `/projects/${projectId}/todos`, { title: 'x', storyPoints: 4 })).status, 400);
  const bulk = await call('POST', `/projects/${projectId}/todos/bulk`, {
    todos: [
      { title: 'Profile page', storyPoints: 5, labels: ['profile'] },
      { title: 'Crash on logout', type: 'bug', priority: 'urgent', storyPoints: 1 },
      { title: 'Settings page', storyPoints: 8 },
      { title: 'Unestimated thing' },
    ],
  });
  assert.equal(bulk.status, 201);
  assert.deepEqual(bulk.json.todos.map((t: { order: number }) => t.order), [1, 2, 3, 4]);
  ids.push(...bulk.json.todos.map((t: { id: string }) => t.id));
  assert.equal((await call('GET', `/projects/${projectId}/todos?sprintId=backlog`)).json.todos.length, 5);
  assert.equal((await call('GET', `/projects/${projectId}/todos?type=bug`)).json.todos.length, 1);
  assert.equal((await call('GET', `/projects/${projectId}/todos?search=PROFILE`)).json.todos.length, 1);
});

await step('todos: reorder backlog with move', async () => {
  const r = await call('POST', `/todos/${ids[3]}/move`, { position: 0 });
  assert.equal(r.status, 200);
  const keys = (await call('GET', `/projects/${projectId}/todos?sprintId=backlog`)).json.todos.map((t: { title: string }) => t.title);
  assert.equal(keys[0], 'Settings page');
});

await step('todos: analysis returns curated resources', async () => {
  const r = await call('GET', `/todos/${ids[0]}/analysis`);
  assert.equal(r.status, 200);
  assert.equal(r.json.todoId, ids[0]);
  assert.ok(r.json.topics.includes('authentication and JWT'));
  assert.ok(r.json.resources.length >= 3);
  assert.ok(r.json.resources.every((resource: { url: string }) => resource.url.startsWith('https://')));
  assert.equal(r.json.searchLinks.length, 3);
  assert.equal((await call('GET', '/todos/does-not-exist/analysis')).status, 404);
});

await step('sprints: create with todos, start, one active only', async () => {
  const s = await call('POST', `/projects/${projectId}/sprints`, { goal: 'Auth', todoIds: [ids[0], ids[1], ids[2]] });
  assert.equal(s.status, 201);
  assert.equal(s.json.sprint.name, 'Sprint 1');
  assert.equal(s.json.sprint.stats.totalPoints, 9);
  sprintId = s.json.sprint.id;
  const s2 = await call('POST', `/projects/${projectId}/sprints`, {});
  nextSprintId = s2.json.sprint.id;
  assert.equal(s2.json.sprint.name, 'Sprint 2');
  const started = await call('POST', `/sprints/${sprintId}/start`, {});
  assert.equal(started.status, 200);
  assert.equal(started.json.sprint.status, 'active');
  assert.ok(started.json.sprint.endDate > started.json.sprint.startDate);
  assert.equal((await call('POST', `/sprints/${nextSprintId}/start`, {})).status, 409);
  const project = await call('GET', `/projects/${projectId}`);
  assert.equal(project.json.project.stats.activeSprint.id, sprintId);
  assert.equal(project.json.project.stats.backlogCount, 2);
});

await step('board: columns, drag between columns, patch status', async () => {
  let board = await call('GET', `/sprints/${sprintId}/todos`);
  assert.equal(board.json.columns.todo.length, 3);
  await call('POST', `/todos/${ids[0]}/move`, { status: 'in_progress', position: 0 });
  const done = await call('PATCH', `/todos/${ids[2]}`, { status: 'done' });
  assert.ok(done.json.todo.completedAt);
  board = await call('GET', `/sprints/${sprintId}/todos`);
  assert.equal(board.json.columns.todo.length, 1);
  assert.equal(board.json.columns.in_progress.length, 1);
  assert.equal(board.json.columns.done.length, 1);
  assert.equal(board.json.sprint.stats.donePoints, 1);
  // move a backlog todo into the sprint's "todo" column
  await call('POST', `/todos/${ids[4]}/move`, { sprintId, status: 'todo', position: 0 });
  board = await call('GET', `/sprints/${sprintId}/todos`);
  assert.equal(board.json.columns.todo[0].id, ids[4]);
});

await step('ai: status, generate todos, plan sprint, chat (mock)', async () => {
  assert.equal((await call('GET', '/ai/status')).json.mode, 'mock');
  const gen = await call('POST', `/projects/${projectId}/ai/generate-todos`, { prompt: 'User profile page' });
  assert.equal(gen.status, 200);
  assert.ok(gen.json.todos.length > 0);
  assert.equal(gen.json.source, 'mock');
  const list = await call('POST', `/projects/${projectId}/ai/generate-todos`, { prompt: '- add avatar\n- fix crash on save\n- edit bio' });
  assert.equal(list.json.todos.length, 3);
  assert.equal(list.json.todos[1].type, 'bug');
  assert.equal((await call('POST', `/projects/${projectId}/ai/generate-todos`, { prompt: '' })).status, 400);
  const plan = await call('POST', `/projects/${projectId}/ai/plan-sprint`, { capacity: 5 });
  assert.equal(plan.status, 200);
  assert.ok(plan.json.totalPoints <= 5);
  assert.ok(plan.json.reasoning.length > 0);
  const chat = await call('POST', `/projects/${projectId}/ai/chat`, { messages: [{ role: 'user', content: 'How is the sprint going?' }] });
  assert.equal(chat.json.message.role, 'assistant');
  assert.match(chat.json.message.content, /Sprint 1/);
  assert.equal((await call('POST', `/projects/${projectId}/ai/chat`, { messages: [{ role: 'assistant', content: 'hi' }] })).status, 400);
});

await step('sprints: complete → unfinished to next sprint, summary, read-only', async () => {
  assert.equal((await call('POST', `/sprints/${sprintId}/complete`, { moveUnfinishedTo: 'nope' })).status, 400);
  const r = await call('POST', `/sprints/${sprintId}/complete`, { moveUnfinishedTo: nextSprintId });
  assert.equal(r.status, 200);
  assert.equal(r.json.sprint.status, 'completed');
  assert.equal(r.json.sprint.completedStats.carriedOver, 3);
  assert.equal(r.json.sprint.completedStats.doneTodos, 1);
  assert.equal((await call('GET', `/sprints/${nextSprintId}/todos`)).json.sprint.stats.totalTodos, 3);
  assert.equal((await call('POST', `/todos/${ids[2]}/move`, { status: 'todo', position: 0 })).status, 409);
  const sum = await call('POST', `/sprints/${sprintId}/ai/summary`);
  assert.equal(sum.status, 200);
  assert.match(sum.json.summary.content, /Highlights/);
  assert.equal(sum.json.sprint.summary.content, sum.json.summary.content);
  assert.equal((await call('POST', `/sprints/${nextSprintId}/ai/summary`)).status, 409);
  const sprints = await call('GET', `/projects/${projectId}/sprints`);
  assert.deepEqual(sprints.json.sprints.map((s: { status: string }) => s.status), ['planned', 'completed']);
});

await step('delete: planned sprint returns todos to backlog, todo delete, 404s', async () => {
  assert.equal((await call('DELETE', `/sprints/${nextSprintId}`)).status, 204);
  assert.equal((await call('GET', `/projects/${projectId}/todos?sprintId=backlog`)).json.todos.length, 4);
  assert.equal((await call('DELETE', `/todos/${ids[3]}`)).status, 204);
  assert.equal((await call('GET', `/todos/${ids[3]}`)).status, 404);
  assert.equal((await call('GET', '/projects/does-not-exist')).status, 404);
  assert.equal((await call('GET', '/nope')).status, 404);
});

await step('groups: create, add member, create group project', async () => {
  token = saraToken;
  const created = await call('POST', '/groups', { name: 'Kanbot Team', description: 'Shared work' });
  assert.equal(created.status, 201);
  groupId = created.json.group.id;
  assert.equal(created.json.group.role, 'owner');
  assert.equal(created.json.group.memberCount, 1);
  assert.equal(created.json.group.projectCount, 0);

  assert.equal((await call('POST', `/groups/${groupId}/members`, { email: 'nobody@test.dev' })).status, 400);
  const maya = await call('POST', '/auth/register', { name: 'Maya', email: 'maya@test.dev', password: 'password123' });
  mayaToken = maya.json.token;
  mayaId = maya.json.user.id;

  token = saraToken;
  const added = await call('POST', `/groups/${groupId}/members`, { email: 'maya@test.dev' });
  assert.equal(added.status, 201);
  assert.equal(added.json.member.role, 'member');
  assert.equal((await call('POST', `/groups/${groupId}/members`, { email: 'maya@test.dev' })).status, 409);
  assert.equal((await call('POST', `/groups/${groupId}/members`, { email: 'sara@test.dev' })).status, 400);
  const members = await call('GET', `/groups/${groupId}/members`);
  assert.deepEqual(members.json.members.map((m: { role: string }) => m.role), ['owner', 'member']);

  const gp = await call('POST', '/projects', { name: 'Team Site', groupId });
  assert.equal(gp.status, 201);
  groupProjectId = gp.json.project.id;
  assert.equal(gp.json.project.groupId, groupId);
  assert.equal(gp.json.project.access, 'owner');
  assert.equal(gp.json.project.group.name, 'Kanbot Team');
  assert.equal((await call('GET', `/groups/${groupId}/projects`)).json.projects.length, 1);

  const todo = await call('POST', `/projects/${groupProjectId}/todos`, { title: 'Team task' });
  groupTodoId = todo.json.todo.id;
  // Sara also owns the auto group backing her first personal project.
  assert.equal((await call('GET', '/groups')).json.groups.length, 2);
});

await step('groups: member can read and update status only', async () => {
  token = mayaToken;
  const groups = await call('GET', '/groups');
  assert.equal(groups.json.groups.length, 1);
  assert.equal(groups.json.groups[0].role, 'member');
  assert.equal((await call('GET', `/groups/${groupId}`)).status, 200);
  assert.equal((await call('GET', `/groups/${groupId}/members`)).json.members.length, 2);

  const project = await call('GET', `/projects/${groupProjectId}`);
  assert.equal(project.status, 200);
  assert.equal(project.json.project.access, 'member');
  assert.equal((await call('GET', `/projects/${groupProjectId}/todos`)).status, 200);
  assert.equal((await call('GET', `/todos/${groupTodoId}`)).status, 200);
  assert.equal((await call('GET', '/projects')).json.projects.some((p: { id: string }) => p.id === groupProjectId), true);

  // Owner-only writes are rejected even when called directly.
  assert.equal((await call('PATCH', `/projects/${groupProjectId}`, { name: 'Hack' })).status, 403);
  assert.equal((await call('POST', `/projects/${groupProjectId}/todos`, { title: 'Nope' })).status, 403);
  assert.equal((await call('POST', `/projects/${groupProjectId}/todos/bulk`, { todos: [{ title: 'Nope' }] })).status, 403);
  assert.equal((await call('PATCH', `/todos/${groupTodoId}`, { title: 'Nope' })).status, 403);
  assert.equal((await call('POST', `/todos/${groupTodoId}/move`, { position: 0 })).status, 403);
  assert.equal((await call('DELETE', `/todos/${groupTodoId}`)).status, 403);
  assert.equal((await call('POST', `/projects/${groupProjectId}/sprints`, {})).status, 403);
  assert.equal((await call('PATCH', `/groups/${groupId}`, { name: 'Hack' })).status, 403);
  assert.equal((await call('DELETE', `/groups/${groupId}`)).status, 403);
  assert.equal((await call('POST', `/projects/${groupProjectId}/ai/generate-todos`, { prompt: 'more work' })).status, 403);
  assert.equal((await call('POST', `/projects/${groupProjectId}/ai/plan-sprint`, { capacity: 5 })).status, 403);

  const updated = await call('PATCH', `/todos/${groupTodoId}/status`, { status: 'in_progress' });
  assert.equal(updated.status, 200);
  assert.equal(updated.json.todo.status, 'in_progress');
  assert.equal((await call('PATCH', `/todos/${groupTodoId}/status`, { status: 'done', title: 'Hack' })).status, 400);

  assert.equal(
    (await call('POST', `/projects/${groupProjectId}/ai/chat`, { messages: [{ role: 'user', content: 'How is it going?' }] })).status,
    200,
  );

  // Personal projects stay private.
  assert.equal((await call('GET', `/projects/${projectId}`)).status, 404);
});

await step('groups: removal and leaving revoke access immediately', async () => {
  token = saraToken;
  assert.equal((await call('DELETE', `/groups/${groupId}/members/${mayaId}`)).status, 204);
  token = mayaToken;
  assert.equal((await call('GET', `/groups/${groupId}`)).status, 404);
  assert.equal((await call('GET', `/projects/${groupProjectId}`)).status, 404);
  assert.equal((await call('GET', `/todos/${groupTodoId}`)).status, 404);

  token = saraToken;
  assert.equal((await call('POST', `/groups/${groupId}/members`, { email: 'maya@test.dev' })).status, 201);
  token = mayaToken;
  assert.equal((await call('POST', `/groups/${groupId}/leave`)).status, 204);
  assert.equal((await call('GET', `/projects/${groupProjectId}`)).status, 404);
  assert.equal((await call('GET', '/groups')).json.groups.length, 0);

  token = saraToken;
  assert.equal((await call('POST', `/groups/${groupId}/leave`)).status, 409);
});

await step('groups: delete cascades projects, sprints and todos', async () => {
  token = saraToken;
  assert.equal((await call('DELETE', `/groups/${groupId}`)).status, 204);
  assert.equal((await call('GET', `/groups/${groupId}`)).status, 404);
  assert.equal((await call('GET', `/projects/${groupProjectId}`)).status, 404);
  assert.equal((await call('GET', `/todos/${groupTodoId}`)).status, 404);
});

await step('projects: add and remove members on the shared project', async () => {
  token = saraToken;
  const created = await call('POST', '/projects', { name: 'Shared Roadmap' });
  assert.equal(created.status, 201);
  const sharedProjectId = created.json.project.id;
  assert.equal(typeof created.json.project.groupId, 'string');
  assert.equal(created.json.project.group.memberCount, 1);
  const before = await call('GET', `/projects/${sharedProjectId}/members`);
  assert.deepEqual(before.json.members.map((m: { role: string }) => m.role), ['owner']);

  const nina = await call('POST', '/auth/register', { name: 'Nina', email: 'nina@test.dev', password: 'password123' });
  const ninaToken = nina.json.token;
  const added = await call('POST', `/projects/${sharedProjectId}/members`, { email: 'nina@test.dev' });
  assert.equal(added.status, 201);
  assert.equal(added.json.member.role, 'member');
  const ninaId = (added.json.member as { userId: string }).userId;
  const ownerId = (before.json.members[0] as { userId: string }).userId;
  assert.equal((await call('POST', `/projects/${sharedProjectId}/members`, { email: 'nina@test.dev' })).status, 409);

  token = ninaToken;
  const shared = await call('GET', `/projects/${sharedProjectId}`);
  assert.equal(shared.status, 200);
  assert.equal(shared.json.project.access, 'member');
  assert.equal(shared.json.project.group.memberCount, 2);
  assert.equal((await call('GET', `/projects/${sharedProjectId}/members`)).json.members.length, 2);
  assert.equal((await call('PATCH', `/projects/${sharedProjectId}`, { name: 'Hack' })).status, 403);
  assert.equal((await call('DELETE', `/projects/${sharedProjectId}/members/${ninaId}`)).status, 403);

  token = saraToken;
  assert.equal((await call('DELETE', `/projects/${sharedProjectId}/members/${ownerId}`)).status, 400);
  assert.equal((await call('DELETE', `/projects/${sharedProjectId}/members/unknown-id`)).status, 404);
  assert.equal((await call('DELETE', `/projects/${sharedProjectId}/members/${ninaId}`)).status, 204);
  assert.equal((await call('GET', `/projects/${sharedProjectId}/members`)).json.members.length, 1);
  token = ninaToken;
  assert.equal((await call('GET', `/projects/${sharedProjectId}`)).status, 404);

  token = saraToken;
  assert.equal((await call('DELETE', `/projects/${sharedProjectId}`)).status, 204);
  assert.equal((await call('GET', `/projects/${sharedProjectId}`)).status, 404);
  // The auto group is removed with its only project.
  assert.equal((await call('GET', '/groups')).json.groups.length, 1);
});

await step("isolation: another user can't see the project", async () => {
  const other = await call('POST', '/auth/register', { name: 'Omar', email: 'omar@test.dev', password: 'password123' });
  token = other.json.token;
  assert.equal((await call('GET', `/projects/${projectId}`)).status, 404);
  assert.equal((await call('GET', `/todos/${ids[0]}`)).status, 404);
  assert.equal((await call('GET', `/todos/${ids[0]}/analysis`)).status, 404);
  assert.equal((await call('GET', '/projects')).json.projects.length, 0);
});

server.close();
console.log(`\nAll ${passed} checks passed.`);
