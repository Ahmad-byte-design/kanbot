/**
 * End-to-end tests for the Streamable HTTP MCP transport.
 *
 * The suite starts the real HTTP server on an ephemeral port and talks to it
 * with `fetch`, so authentication, session management, JSON-RPC framing and
 * the transport itself are all exercised. It writes to a throwaway database
 * file and never touches ./data/db.json.
 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import type { Data } from '../../db/store.js';
import type { ProjectStatus } from '../../types/api.js';

const dir = mkdtempSync(join(tmpdir(), 'kanbot-mcp-http-test-'));
const dbFile = join(dir, 'db.json');
const API_KEY = 'test-secret-key-for-kanbot-http';

process.env.DATA_FILE = dbFile;
process.env.NODE_ENV = 'test';
process.env.KANBOT_MCP_USER_EMAIL = 'http-owner@test.dev';
process.env.KANBOT_MCP_API_KEY = API_KEY;

const OWNER_ID = randomUUID();
const PROJECT_ID = randomUUID();
const TODO_ID = randomUUID();

const STATUSES: ProjectStatus[] = [
  { id: 'todo', name: 'To do', color: 'slate', done: false, order: 0 },
  { id: 'in_progress', name: 'In progress', color: 'blue', done: false, order: 1 },
  { id: 'done', name: 'Done', color: 'green', done: true, order: 2 },
];

const at = '2026-01-01T00:00:00.000Z';

const fixture: Data = {
  users: [
    {
      id: OWNER_ID,
      name: 'HTTP Owner',
      email: 'http-owner@test.dev',
      passwordHash: 'not-a-real-hash',
      createdAt: at,
    },
  ],
  groups: [],
  memberships: [],
  sprints: [],
  projects: [
    {
      id: PROJECT_ID,
      userId: OWNER_ID,
      groupId: null,
      name: 'HTTP Project',
      key: 'HTP',
      description: 'Fixture for the HTTP transport',
      background: null,
      icon: 'layers',
      statuses: STATUSES,
      nextTodoNumber: 2,
      nextSprintNumber: 1,
      createdAt: at,
      updatedAt: at,
    },
  ],
  todos: [
    {
      id: TODO_ID,
      projectId: PROJECT_ID,
      sprintId: null,
      key: 'HTP-1',
      title: 'HTTP fixture todo',
      description: '',
      type: 'task',
      status: 'todo',
      priority: 'medium',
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
const {
  createKanbotHttpServer,
  readHttpConfig,
  startHttpServer,
  MCP_HTTP_PATH,
  DEFAULT_MCP_HTTP_PORT,
  DEFAULT_MCP_HTTP_HOST,
} = await import('../http.js');

db.reset(fixture);
await db.flush();

let running: Awaited<ReturnType<typeof startHttpServer>>;
let baseUrl = '';
let nextId = 1;

before(async () => {
  assert.equal(process.env.DATA_FILE, dbFile);
  running = await startHttpServer({ host: '127.0.0.1', port: 0, apiKey: API_KEY });
  baseUrl = running.url;
});

after(async () => {
  await running.close();
});

function authHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    Authorization: `Bearer ${API_KEY}`,
    ...extra,
  };
}

interface RpcMessage {
  jsonrpc?: string;
  id?: number | string | null;
  result?: any;
  error?: { code: number; message: string };
}

/** Read either a JSON response or the final JSON-RPC message of an SSE body. */
async function parseRpc(res: Response): Promise<RpcMessage | undefined> {
  const text = await res.text();
  if (!text.trim()) return undefined;

  const contentType = res.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) return JSON.parse(text) as RpcMessage;

  const messages: RpcMessage[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (!line.startsWith('data:')) continue;
    const data = line.slice(5).trim();
    if (!data) continue;
    try {
      messages.push(JSON.parse(data) as RpcMessage);
    } catch {
      // Ignore keep-alive or malformed event fragments; the final data frame
      // carries the JSON-RPC response.
    }
  }
  return messages.at(-1);
}

async function post(body: unknown, extraHeaders: Record<string, string> = {}): Promise<Response> {
  return fetch(baseUrl, {
    method: 'POST',
    headers: authHeaders(extraHeaders),
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

async function rpc(
  sessionId: string,
  method: string,
  params?: unknown,
): Promise<{ status: number; message: RpcMessage | undefined }> {
  const res = await post(
    { jsonrpc: '2.0', id: nextId++, method, ...(params === undefined ? {} : { params }) },
    { 'Mcp-Session-Id': sessionId },
  );
  return { status: res.status, message: await parseRpc(res) };
}

/** Initialize a session the way a Streamable HTTP client does. */
async function initialize(): Promise<string> {
  const res = await post({
    jsonrpc: '2.0',
    id: nextId++,
    method: 'initialize',
    params: {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'kanbot-http-test', version: '1.0.0' },
    },
  });
  assert.equal(res.status, 200, 'initialize should succeed');

  const sessionId = res.headers.get('mcp-session-id');
  assert.ok(sessionId, 'initialize should return Mcp-Session-Id');

  const message = await parseRpc(res);
  assert.equal(message?.result?.serverInfo?.name, 'kanbot');

  const ack = await post(
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { 'Mcp-Session-Id': sessionId },
  );
  assert.equal(ack.status, 202, 'notifications/initialized should return 202 Accepted');
  return sessionId;
}

async function deleteSession(sessionId: string): Promise<Response> {
  return fetch(baseUrl, {
    method: 'DELETE',
    headers: authHeaders({ 'Mcp-Session-Id': sessionId }),
  });
}

describe('Kanbot Streamable HTTP MCP transport', () => {
  it('defaults to 127.0.0.1:3001 and the /mcp endpoint', () => {
    const config = readHttpConfig({});
    assert.equal(config.port, DEFAULT_MCP_HTTP_PORT);
    assert.equal(config.port, 3001);
    assert.equal(config.host, DEFAULT_MCP_HTTP_HOST);
    assert.equal(config.host, '127.0.0.1');
    assert.equal(MCP_HTTP_PATH, '/mcp');
  });

  it('refuses to start without an API key', () => {
    assert.throws(
      () => createKanbotHttpServer({ host: '127.0.0.1', port: 0, apiKey: '' }),
      /KANBOT_MCP_API_KEY/,
    );
  });

  it('starts the HTTP server on an available port with /mcp as the endpoint', () => {
    assert.ok(running.port > 0);
    assert.equal(baseUrl, `http://127.0.0.1:${running.port}/mcp`);
    assert.equal(running.server.listening, true);
  });

  it('rejects missing and invalid bearer tokens with 401', async () => {
    const initializeBody = {
      jsonrpc: '2.0',
      id: nextId++,
      method: 'initialize',
      params: {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: { name: 'no-auth', version: '1.0.0' },
      },
    };

    const missing = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify(initializeBody),
    });
    assert.equal(missing.status, 401);
    assert.match(missing.headers.get('www-authenticate') ?? '', /Bearer/);

    const invalid = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        Authorization: 'Bearer definitely-not-the-key',
      },
      body: JSON.stringify(initializeBody),
    });
    assert.equal(invalid.status, 401);

    const getWithoutAuth = await fetch(baseUrl, { method: 'GET' });
    assert.equal(getWithoutAuth.status, 401);

    const deleteWithoutAuth = await fetch(baseUrl, { method: 'DELETE' });
    assert.equal(deleteWithoutAuth.status, 401);
  });

  it('initializes a session and advertises exactly the 10 tools', async () => {
    const sessionId = await initialize();
    try {
      const { status, message } = await rpc(sessionId, 'tools/list', {});
      assert.equal(status, 200);
      const names = (message?.result?.tools ?? []).map((tool: { name: string }) => tool.name).sort();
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
    } finally {
      await deleteSession(sessionId);
    }
  });

  it('executes a CRUD tool call and shares the database with STDIO', async () => {
    const sessionId = await initialize();
    try {
      const listed = await rpc(sessionId, 'tools/call', { name: 'list_projects', arguments: {} });
      assert.equal(listed.status, 200);
      assert.equal(listed.message?.result?.structuredContent?.count, 1);

      const created = await rpc(sessionId, 'tools/call', {
        name: 'create_todo',
        arguments: { projectId: PROJECT_ID, title: 'Created over Streamable HTTP' },
      });
      const createdTodo = created.message?.result?.structuredContent?.todo;
      assert.equal(createdTodo?.title, 'Created over Streamable HTTP');
      assert.match(createdTodo?.key ?? '', /^HTP-\d+$/);
      assert.notEqual(createdTodo?.key, 'HTP-1');

      const fetched = await rpc(sessionId, 'tools/call', {
        name: 'get_todo',
        arguments: { todoId: createdTodo.id },
      });
      assert.equal(fetched.message?.result?.structuredContent?.todo?.id, createdTodo.id);

      const updated = await rpc(sessionId, 'tools/call', {
        name: 'update_todo',
        arguments: { todoId: createdTodo.id, priority: 'high' },
      });
      assert.equal(updated.message?.result?.structuredContent?.todo?.priority, 'high');

      const deleted = await rpc(sessionId, 'tools/call', {
        name: 'delete_todo',
        arguments: { todoId: createdTodo.id, confirm: true },
      });
      assert.equal(deleted.message?.result?.structuredContent?.deleted?.id, createdTodo.id);

      const missing = await rpc(sessionId, 'tools/call', {
        name: 'get_todo',
        arguments: { todoId: createdTodo.id },
      });
      assert.equal(missing.message?.result?.isError, true);
      assert.match(missing.message?.result?.content?.[0]?.text ?? '', /NOT_FOUND/);
    } finally {
      await deleteSession(sessionId);
    }
  });

  it('handles multiple sessions independently and cleans up deleted ones', async () => {
    const first = await initialize();
    const second = await initialize();
    assert.notEqual(first, second);

    try {
      for (const sessionId of [first, second]) {
        const { status, message } = await rpc(sessionId, 'tools/list', {});
        assert.equal(status, 200);
        assert.equal(message?.result?.tools?.length, 10);
      }

      const deleted = await deleteSession(first);
      assert.equal(deleted.status, 200);

      const gone = await rpc(first, 'tools/list', {});
      assert.equal(gone.status, 404);

      const stillAlive = await rpc(second, 'tools/list', {});
      assert.equal(stillAlive.status, 200);
    } finally {
      await deleteSession(first);
      await deleteSession(second);
    }
  });

  it('returns 404 for unknown sessions and unknown routes', async () => {
    const unknownSession = await rpc(randomUUID(), 'tools/list', {});
    assert.equal(unknownSession.status, 404);

    const unknownRoute = await fetch(new URL('/not-mcp', baseUrl), {
      method: 'GET',
      headers: authHeaders(),
    });
    assert.equal(unknownRoute.status, 404);
  });

  it('opens the GET SSE stream for a valid session', async () => {
    const sessionId = await initialize();
    const controller = new AbortController();
    try {
      const res = await fetch(baseUrl, {
        method: 'GET',
        headers: authHeaders({
          Accept: 'text/event-stream',
          'Mcp-Session-Id': sessionId,
        }),
        signal: controller.signal,
      });
      assert.equal(res.status, 200);
      assert.match(res.headers.get('content-type') ?? '', /text\/event-stream/);
    } finally {
      controller.abort();
      await deleteSession(sessionId);
    }
  });

  it('rejects unsupported methods with 405 and an Allow header', async () => {
    const res = await fetch(baseUrl, { method: 'PUT', headers: authHeaders(), body: '{}' });
    assert.equal(res.status, 405);
    assert.match(res.headers.get('allow') ?? '', /GET/);
    assert.match(res.headers.get('allow') ?? '', /POST/);
    assert.match(res.headers.get('allow') ?? '', /DELETE/);
  });

  it('returns a JSON-RPC parse error for invalid JSON', async () => {
    const res = await post('{ this is not json');
    assert.equal(res.status, 400);
    const message = (await res.json()) as RpcMessage;
    assert.equal(message.error?.code, -32700);
    assert.match(message.error?.message ?? '', /Parse error/i);
  });

  it('rejects a non-initialize POST without a session', async () => {
    const res = await post({ jsonrpc: '2.0', id: nextId++, method: 'tools/list', params: {} });
    assert.equal(res.status, 400);
    const message = (await res.json()) as RpcMessage;
    assert.equal(message.error?.code, -32000);
  });

  it('returns a JSON-RPC error for an unknown method inside a session', async () => {
    const sessionId = await initialize();
    try {
      const { status, message } = await rpc(sessionId, 'does/not/exist', {});
      assert.equal(status, 200);
      assert.ok(message?.error, 'unknown methods should return a JSON-RPC error');
      assert.notEqual(message?.error?.code, 0);
    } finally {
      await deleteSession(sessionId);
    }
  });

  it('requires a session id for GET and DELETE', async () => {
    const get = await fetch(baseUrl, { method: 'GET', headers: authHeaders() });
    assert.equal(get.status, 400);

    const del = await fetch(baseUrl, { method: 'DELETE', headers: authHeaders() });
    assert.equal(del.status, 400);
  });
});
