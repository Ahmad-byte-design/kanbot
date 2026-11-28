#!/usr/bin/env node
/**
 * Remote MCP entry point: Streamable HTTP transport.
 *
 * Exposes the same 10 Kanbot tools as the STDIO server at:
 *
 *   http://127.0.0.1:3001/mcp
 *
 * The client's Kanbot JWT is the user identity:
 *
 *   Authorization: Bearer <KANBOT_JWT>
 *
 * `KANBOT_MCP_API_KEY`, when configured, is an additional service-level gate
 * sent as `X-Kanbot-MCP-Key`. Each MCP session is bound to the user in the JWT
 * and the token is verified again on every request.
 *
 * Run with `npm run mcp:http` (tsx), `node dist/mcp/http.js` after building,
 * or mount `createMcpHandler()` in the main backend process at `/mcp`.
 */
import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { UserRecord } from '../db/store.js';
import { bootstrapMcpEnv } from './utils/bootstrap.js';
import { log } from './utils/logger.js';

// `DATA_FILE` and `.env` must be resolved before the store is imported.
bootstrapMcpEnv();

const { db } = await import('../db/store.js');
const { verifyToken } = await import('../lib/jwt.js');
const { createKanbotMcpServer } = await import('./server.js');
const { StreamableHTTPServerTransport: HttpTransport } = await import(
  '@modelcontextprotocol/sdk/server/streamableHttp.js'
);

export const MCP_HTTP_PATH = '/mcp';
export const DEFAULT_MCP_HTTP_PORT = 3001;
export const DEFAULT_MCP_HTTP_HOST = '127.0.0.1';

const MAX_BODY_BYTES = 1_048_576; // 1 MiB; MCP argument payloads are small.
const MAX_SESSIONS = 100;
const SESSION_IDLE_MS = 30 * 60 * 1000;
const SESSION_SWEEP_MS = 60 * 1000;

export interface McpHandlerConfig {
  /** Optional service-level key. Empty means no extra key is required. */
  apiKey: string;
}

export interface HttpConfig extends McpHandlerConfig {
  host: string;
  port: number;
}

/** Read `MCP_HTTP_HOST`, `MCP_HTTP_PORT` and the optional service key. */
export function readHttpConfig(source: NodeJS.ProcessEnv = process.env): HttpConfig {
  const rawPort = source.MCP_HTTP_PORT?.trim() || String(DEFAULT_MCP_HTTP_PORT);
  const port = Number(rawPort);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`MCP_HTTP_PORT must be an integer between 0 and 65535 (received "${rawPort}").`);
  }
  return {
    host: source.MCP_HTTP_HOST?.trim() || DEFAULT_MCP_HTTP_HOST,
    port,
    // Port 0 is allowed for tests: the OS assigns an ephemeral port.
    apiKey: source.KANBOT_MCP_API_KEY?.trim() ?? '',
  };
}

// ── Authentication ──────────────────────────────────────────────────────────

function sha256(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}

/** Constant-time comparison; hashing first also hides the secret's length. */
function secretsMatch(provided: string, expected: string): boolean {
  return timingSafeEqual(sha256(provided), sha256(expected));
}

/** The Kanbot JWT, which identifies the acting user. */
function bearerToken(req: IncomingMessage): string | undefined {
  const header = req.headers.authorization;
  if (typeof header !== 'string') return undefined;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match?.[1]?.trim() || undefined;
}

/** Optional service-level key; never used as the user identity. */
function serviceKey(req: IncomingMessage): string | undefined {
  const raw = req.headers['x-kanbot-mcp-key'];
  return Array.isArray(raw) ? raw[0] : raw;
}

function isServiceAuthorized(req: IncomingMessage, config: McpHandlerConfig): boolean {
  if (!config.apiKey) return true;
  const provided = serviceKey(req);
  return provided !== undefined && secretsMatch(provided, config.apiKey);
}

async function resolveRequestUser(req: IncomingMessage): Promise<UserRecord | null> {
  const token = bearerToken(req);
  if (!token) return null;
  const payload = verifyToken(token);
  if (!payload) return null;

  // Pick up users created through the REST process sharing this database.
  db.syncFromDisk();
  return db.data.users.find((user) => user.id === payload.sub) ?? null;
}

// ── HTTP helpers ────────────────────────────────────────────────────────────

function sendJson(
  res: ServerResponse,
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): void {
  if (res.headersSent) return;
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(payload),
    'Cache-Control': 'no-store',
    ...headers,
  });
  res.end(payload);
}

function sendRpcError(
  res: ServerResponse,
  status: number,
  code: number,
  message: string,
  headers: Record<string, string> = {},
): void {
  sendJson(res, status, { jsonrpc: '2.0', error: { code, message }, id: null }, headers);
}

function sendUnauthorized(res: ServerResponse, message?: string): void {
  sendRpcError(res, 401, -32001, message ?? 'Unauthorized: missing or invalid Kanbot user token', {
    'WWW-Authenticate': 'Bearer realm="kanbot-mcp"',
  });
}

function sendNotFound(res: ServerResponse): void {
  sendJson(res, 404, { error: 'NOT_FOUND', message: 'Not found' });
}

class BodyTooLargeError extends Error {
  constructor() {
    super('Request body too large');
    this.name = 'BodyTooLargeError';
  }
}

function readBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  return new Promise((resolveBody, rejectBody) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let tooLarge = false;

    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > limit) {
        tooLarge = true;
        chunks.length = 0; // stop buffering, but drain the rest of the request
        return;
      }
      if (!tooLarge) chunks.push(chunk);
    });
    req.on('end', () => {
      if (tooLarge) rejectBody(new BodyTooLargeError());
      else resolveBody(Buffer.concat(chunks));
    });
    req.on('error', rejectBody);
  });
}

function sessionIdOf(req: IncomingMessage): string | undefined {
  const raw = req.headers['mcp-session-id'];
  return Array.isArray(raw) ? raw[0] : raw;
}

// ── Sessions ────────────────────────────────────────────────────────────────

interface Session {
  server: McpServer;
  transport: StreamableHTTPServerTransport;
  lastActive: number;
  open: number;
  /** The Kanbot user this MCP session is bound to. */
  userId: string;
}

export interface McpHandler {
  /** Handle one MCP HTTP request. Does not listen on a port. */
  handle(req: IncomingMessage, res: ServerResponse): Promise<void>;
  /** Close every session and stop the idle sweeper. Safe to call twice. */
  close(): Promise<void>;
}

export interface KanbotHttpServer {
  server: Server;
  /** Close every session and stop the listener. Safe to call more than once. */
  close(): Promise<void>;
}

export interface RunningHttpServer extends KanbotHttpServer {
  host: string;
  port: number;
  url: string;
}

/**
 * Build a per-user MCP request handler that can be mounted in any `node:http`
 * server. Each session gets its own McpServer and is bound to the user in the
 * JWT used to create it; later requests must carry a valid JWT for that same
 * user.
 */
export function createMcpHandler(config: McpHandlerConfig): McpHandler {
  if (!config.apiKey) {
    log.warn('KANBOT_MCP_API_KEY is not set; remote MCP will rely on the user JWT only.');
  }

  const sessions = new Map<string, Session>();
  let closePromise: Promise<void> | undefined;

  const sweeper = setInterval(() => {
    const cutoff = Date.now() - SESSION_IDLE_MS;
    for (const [sessionId, session] of sessions) {
      if (session.open === 0 && session.lastActive < cutoff) {
        sessions.delete(sessionId);
        void session.server.close().catch((err: unknown) => {
          log.warn(`Failed to close idle MCP session: ${errorMessage(err)}`);
        });
        log.info(`Closed idle MCP session (${sessions.size} active).`);
      }
    }
  }, SESSION_SWEEP_MS);
  sweeper.unref();

  /** Count an in-flight response so idle cleanup never kills an SSE stream. */
  function track(session: Session, res: ServerResponse): void {
    if (!res.socket || res.destroyed) return;
    session.open += 1;
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      session.open = Math.max(0, session.open - 1);
      session.lastActive = Date.now();
    };
    res.once('close', done);
    res.once('finish', done);
  }

  async function handlePost(
    req: IncomingMessage,
    res: ServerResponse,
    user: UserRecord,
  ): Promise<void> {
    let body: unknown;
    try {
      const raw = await readBody(req, MAX_BODY_BYTES);
      if (raw.length === 0) {
        sendRpcError(res, 400, -32600, 'Invalid Request: empty request body');
        return;
      }
      try {
        body = JSON.parse(raw.toString('utf8'));
      } catch {
        sendRpcError(res, 400, -32700, 'Parse error: invalid JSON');
        return;
      }
    } catch (err) {
      if (err instanceof BodyTooLargeError) {
        sendRpcError(res, 413, -32600, `Request body exceeds ${MAX_BODY_BYTES} bytes`);
        return;
      }
      sendRpcError(res, 400, -32700, 'Parse error: could not read request body');
      return;
    }

    // Existing session: hand the request to that session's transport.
    const sessionId = sessionIdOf(req);
    if (sessionId) {
      const session = sessions.get(sessionId);
      if (!session) {
        sendRpcError(res, 404, -32001, 'Session not found');
        return;
      }
      if (session.userId !== user.id) {
        sendUnauthorized(res, 'Unauthorized: MCP session belongs to another user');
        return;
      }
      session.lastActive = Date.now();
      track(session, res);
      await session.transport.handleRequest(req, res, body);
      return;
    }

    // No session: only an initialize request may create one.
    if (!isInitializeRequest(body)) {
      sendRpcError(
        res,
        400,
        -32000,
        'Bad Request: no valid session ID. Send an initialize request first.',
      );
      return;
    }

    if (sessions.size >= MAX_SESSIONS) {
      sendRpcError(res, 503, -32000, 'Too many open sessions');
      return;
    }

    let entry: Session | undefined;
    const transport = new HttpTransport({
      sessionIdGenerator: () => randomUUID(),
      onsessioninitialized: (id) => {
        // `entry` is assigned before handleRequest() below runs.
        if (entry) sessions.set(id, entry);
        log.info(`MCP session initialized for ${user.email} (${sessions.size} active).`);
      },
      onsessionclosed: (id) => {
        sessions.delete(id);
        log.info(`MCP session closed (${sessions.size} active).`);
      },
    });
    transport.onclose = () => {
      const id = transport.sessionId;
      if (id) sessions.delete(id);
    };
    transport.onerror = (err) => log.warn(`MCP transport error: ${err.message}`);

    const server = createKanbotMcpServer(() => user);
    entry = { server, transport, lastActive: Date.now(), open: 0, userId: user.id };

    try {
      await server.connect(transport);
      track(entry, res);
      await transport.handleRequest(req, res, body);
    } catch (err) {
      const id = transport.sessionId;
      if (id) sessions.delete(id);
      await server.close().catch(() => undefined);
      log.error(`Failed to initialize MCP session: ${errorMessage(err)}`);
      if (!res.headersSent) sendRpcError(res, 500, -32603, 'Internal server error');
    }
  }

  async function handleGet(
    req: IncomingMessage,
    res: ServerResponse,
    user: UserRecord,
  ): Promise<void> {
    const sessionId = sessionIdOf(req);
    if (!sessionId) {
      sendRpcError(res, 400, -32000, 'Bad Request: Mcp-Session-Id header is required');
      return;
    }
    const session = sessions.get(sessionId);
    if (!session) {
      sendRpcError(res, 404, -32001, 'Session not found');
      return;
    }
    if (session.userId !== user.id) {
      sendUnauthorized(res, 'Unauthorized: MCP session belongs to another user');
      return;
    }
    session.lastActive = Date.now();
    track(session, res);
    await session.transport.handleRequest(req, res);
  }

  async function handleDelete(
    req: IncomingMessage,
    res: ServerResponse,
    user: UserRecord,
  ): Promise<void> {
    const sessionId = sessionIdOf(req);
    if (!sessionId) {
      sendRpcError(res, 400, -32000, 'Bad Request: Mcp-Session-Id header is required');
      return;
    }
    const session = sessions.get(sessionId);
    if (!session) {
      sendRpcError(res, 404, -32001, 'Session not found');
      return;
    }
    if (session.userId !== user.id) {
      sendUnauthorized(res, 'Unauthorized: MCP session belongs to another user');
      return;
    }
    session.lastActive = Date.now();
    track(session, res);
    try {
      await session.transport.handleRequest(req, res);
    } finally {
      // onsessionclosed/onclose normally do this; keep it idempotent.
      sessions.delete(sessionId);
    }
  }

  async function handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
    let pathname: string;
    try {
      pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
    } catch {
      sendNotFound(res);
      return;
    }

    if (pathname !== MCP_HTTP_PATH && pathname !== `${MCP_HTTP_PATH}/`) {
      sendNotFound(res);
      return;
    }

    if (!isServiceAuthorized(req, config)) {
      log.warn(
        `Rejected MCP request with invalid service key from ${
          req.socket.remoteAddress ?? 'unknown'
        }.`,
      );
      sendUnauthorized(res, 'Unauthorized: missing or invalid MCP service key');
      return;
    }

    const user = await resolveRequestUser(req);
    if (!user) {
      log.warn(
        `Rejected unauthenticated ${req.method ?? 'request'} ${MCP_HTTP_PATH} from ${
          req.socket.remoteAddress ?? 'unknown'
        }.`,
      );
      sendUnauthorized(res);
      return;
    }

    switch (req.method) {
      case 'POST':
        await handlePost(req, res, user);
        return;
      case 'GET':
        await handleGet(req, res, user);
        return;
      case 'DELETE':
        await handleDelete(req, res, user);
        return;
      default:
        sendJson(
          res,
          405,
          {
            jsonrpc: '2.0',
            error: { code: -32000, message: `Method ${req.method ?? ''} not allowed` },
            id: null,
          },
          { Allow: 'GET, POST, DELETE' },
        );
    }
  }

  async function doClose(): Promise<void> {
    clearInterval(sweeper);
    const active = [...sessions.values()];
    sessions.clear();
    // Closing each McpServer closes its transport, which ends open SSE streams.
    await Promise.allSettled(active.map((session) => session.server.close()));
  }

  return {
    handle: handleRequest,
    close() {
      closePromise ??= doClose();
      return closePromise;
    },
  };
}

/**
 * Build a standalone Streamable HTTP server. The backend can instead mount
 * `createMcpHandler()` in its own HTTP server so REST and MCP share one port.
 */
export function createKanbotHttpServer(config: HttpConfig): KanbotHttpServer {
  const handler = createMcpHandler({ apiKey: config.apiKey });
  let closePromise: Promise<void> | undefined;

  const server = createServer((req, res) => {
    void handler.handle(req, res).catch((err: unknown) => {
      log.error(
        `Error handling ${req.method ?? 'request'} ${req.url ?? ''}: ${errorMessage(err)}`,
        err instanceof Error ? err.stack : undefined,
      );
      if (!res.headersSent) sendRpcError(res, 500, -32603, 'Internal server error');
      else res.end();
    });
  });

  server.on('clientError', (_err, socket) => {
    if (socket.writable) socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
  });

  return {
    server,
    close() {
      closePromise ??= (async () => {
        await handler.close();
        await new Promise<void>((resolveClose) => {
          server.close(() => resolveClose());
          // Do not wait for keep-alive or SSE connections indefinitely.
          server.closeAllConnections?.();
        });
      })();
      return closePromise;
    },
  };
}

export async function startHttpServer(
  config: HttpConfig = readHttpConfig(),
): Promise<RunningHttpServer> {
  const instance = createKanbotHttpServer(config);

  try {
    await new Promise<void>((resolveListen, rejectListen) => {
      const onError = (err: Error) => {
        instance.server.off('listening', onListening);
        rejectListen(err);
      };
      const onListening = () => {
        instance.server.off('error', onError);
        resolveListen();
      };
      instance.server.once('error', onError);
      instance.server.once('listening', onListening);
      instance.server.listen(config.port, config.host);
    });
  } catch (err) {
    await instance.close().catch(() => undefined);
    throw err;
  }

  const address = instance.server.address();
  const port = typeof address === 'object' && address !== null ? address.port : config.port;
  const displayHost = config.host === '0.0.0.0' || config.host === '::' ? '127.0.0.1' : config.host;

  return {
    ...instance,
    host: config.host,
    port,
    url: `http://${displayHost}:${port}${MCP_HTTP_PATH}`,
  };
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** Start the standalone server from the environment and keep it running. */
export async function main(): Promise<void> {
  const config = readHttpConfig();
  const running = await startHttpServer(config);
  log.info(`Kanbot MCP Streamable HTTP listening on ${running.url}`);
  log.info('Authentication: Authorization: Bearer <Kanbot JWT> identifies the acting user.');
  log.info(
    config.apiKey
      ? `Optional service key enabled: X-Kanbot-MCP-Key (${config.apiKey.length} chars loaded; value not logged).`
      : 'KANBOT_MCP_API_KEY is not set; only the user JWT is required.',
  );

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    log.info(`Received ${signal}; closing sessions and shutting down.`);
    await running.close().catch((err: unknown) => {
      log.warn(`Error during shutdown: ${errorMessage(err)}`);
    });
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

function isDirectRun(): boolean {
  const argv = process.argv[1];
  if (!argv) return false;
  const modulePath = fileURLToPath(import.meta.url);
  try {
    return realpathSync(resolve(argv)) === realpathSync(modulePath);
  } catch {
    return resolve(argv) === modulePath;
  }
}

if (isDirectRun()) {
  // Keep stdout free of accidental logging in case this process is ever
  // launched by a stdio-capable client; diagnostics belong on stderr anyway.
  console.log = (...args: unknown[]) => console.error(...args);

  process.on('uncaughtException', (err) => {
    log.error('Uncaught exception; HTTP MCP server is stopping.', err);
    process.exit(1);
  });
  process.on('unhandledRejection', (reason) => {
    log.error('Unhandled promise rejection; HTTP MCP server is stopping.', reason);
    process.exit(1);
  });

  main().catch((err) => {
    log.error(`Failed to start the Kanbot HTTP MCP server: ${errorMessage(err)}`);
    process.exit(1);
  });
}
