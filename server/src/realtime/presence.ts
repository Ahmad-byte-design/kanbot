/**
 * Authenticated, project-scoped presence over a WebSocket.
 *
 * Transport: `ws(s)://<api-host>/api/presence?token=<jwt>`.
 *
 * Presence is deliberately ephemeral: the rooms below live in memory only and
 * cursor coordinates are never written to the JSON store. When the server
 * restarts, everyone reconnects and a fresh snapshot is sent.
 *
 * Access is checked when the socket connects and again on every
 * `presence:join`, so removing a member from a group takes effect immediately.
 */
import type { IncomingMessage, Server } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { z } from 'zod';
import { db, type UserRecord } from '../db/store.js';
import { verifyToken } from '../lib/jwt.js';
import { projectRoleOf } from '../services/access.service.js';
import type { PresenceMember, PresenceServerMessage, PresenceState } from '../types/api.js';

interface Session {
  ws: WebSocket;
  user: UserRecord;
  projectId: string | null;
  surfaceId: string | null;
  cursorColor: string;
  state: PresenceState;
  lastSeen: number;
}

const HEARTBEAT_TIMEOUT_MS = 35_000;
const SWEEP_INTERVAL_MS = 10_000;

/** Stable, distinguishable colours. A user keeps the same one for a session. */
const CURSOR_COLORS = [
  '#2563eb',
  '#db2777',
  '#ea580c',
  '#16a34a',
  '#9333ea',
  '#0891b2',
  '#ca8a04',
  '#dc2626',
  '#4f46e5',
  '#0d9488',
];

const clientMessage = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('presence:join'),
    projectId: z.string().min(1),
    surfaceId: z.string().min(1).max(200),
  }),
  z.object({
    type: z.literal('presence:heartbeat'),
    projectId: z.string().min(1),
    surfaceId: z.string().min(1).max(200),
    state: z.enum(['online', 'away']).optional(),
  }),
  z.object({
    type: z.literal('cursor:move'),
    projectId: z.string().min(1),
    surfaceId: z.string().min(1).max(200),
    x: z.number().min(0).max(1),
    y: z.number().min(0).max(1),
  }),
  z.object({
    type: z.literal('cursor:leave'),
    projectId: z.string().min(1),
    surfaceId: z.string().min(1).max(200),
  }),
  z.object({
    type: z.literal('presence:leave'),
    projectId: z.string().min(1),
  }),
]);

let wss: WebSocketServer | null = null;
let sweeper: NodeJS.Timeout | null = null;

/** projectId → userId → session. One live presence session per user per project. */
const rooms = new Map<string, Map<string, Session>>();
const sessions = new Set<Session>();

function colorFor(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i += 1) {
    hash = (hash * 31 + userId.charCodeAt(i)) | 0;
  }
  return CURSOR_COLORS[Math.abs(hash) % CURSOR_COLORS.length]!;
}

function send(ws: WebSocket, message: PresenceServerMessage) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(message));
}

function error(ws: WebSocket, code: 'FORBIDDEN' | 'NOT_FOUND' | 'VALIDATION_ERROR', message: string) {
  send(ws, { type: 'presence:error', code, message });
}

function toMember(session: Session): PresenceMember {
  return {
    userId: session.user.id,
    displayName: session.user.name,
    cursorColor: session.cursorColor,
    state: session.state,
  };
}

function snapshot(projectId: string): PresenceServerMessage {
  const room = rooms.get(projectId);
  return {
    type: 'presence:snapshot',
    projectId,
    members: room ? [...room.values()].map(toMember) : [],
  };
}

function broadcast(projectId: string, message: PresenceServerMessage, except?: Session) {
  const room = rooms.get(projectId);
  if (!room) return;
  for (const session of room.values()) {
    if (session !== except) send(session.ws, message);
  }
}

/** Tell peers on one surface that a remote pointer left it. */
function broadcastCursorLeft(projectId: string, userId: string, surfaceId: string, except?: Session) {
  const room = rooms.get(projectId);
  if (!room) return;
  const message: PresenceServerMessage = { type: 'cursor:left', projectId, userId, surfaceId };
  for (const session of room.values()) {
    if (session !== except && session.surfaceId === surfaceId) send(session.ws, message);
  }
}

function leave(session: Session, notify = true) {
  const projectId = session.projectId;
  if (!projectId) return;
  const room = rooms.get(projectId);
  if (room && room.get(session.user.id) === session) {
    room.delete(session.user.id);
    if (room.size === 0) rooms.delete(projectId);
    if (notify) broadcast(projectId, { type: 'presence:left', projectId, userId: session.user.id }, session);
  }
  session.projectId = null;
  session.surfaceId = null;
}

function join(session: Session, projectId: string, surfaceId: string) {
  const project = db.data.projects.find((item) => item.id === projectId);
  if (!project) {
    error(session.ws, 'NOT_FOUND', 'Project not found.');
    session.ws.close(4404, 'Project not found');
    return;
  }
  if (!projectRoleOf(project, session.user.id)) {
    error(session.ws, 'FORBIDDEN', 'You no longer have access to this project.');
    session.ws.close(4403, 'Access denied');
    return;
  }

  // Switching surfaces hides the old cursor immediately for peers still there.
  if (session.projectId === projectId && session.surfaceId && session.surfaceId !== surfaceId) {
    broadcastCursorLeft(projectId, session.user.id, session.surfaceId, session);
  }

  if (session.projectId && session.projectId !== projectId) leave(session);

  const room = rooms.get(projectId) ?? new Map<string, Session>();
  rooms.set(projectId, room);
  const existing = room.get(session.user.id);
  const isNewMember = !existing;
  if (existing && existing !== session) {
    // A second tab replaced the first connection for this user.
    sessions.delete(existing);
    existing.projectId = null;
    existing.surfaceId = null;
    try {
      existing.ws.close(4001, 'Replaced by a new connection');
    } catch {
      /* already closed */
    }
  }

  room.set(session.user.id, session);
  session.projectId = projectId;
  session.surfaceId = surfaceId;
  session.lastSeen = Date.now();
  send(session.ws, snapshot(projectId));
  if (isNewMember) {
    broadcast(projectId, { type: 'presence:joined', projectId, member: toMember(session) }, session);
  }
}

function handleMessage(session: Session, raw: string) {
  session.lastSeen = Date.now();
  let message: z.infer<typeof clientMessage>;
  try {
    message = clientMessage.parse(JSON.parse(raw));
  } catch {
    error(session.ws, 'VALIDATION_ERROR', 'Invalid presence message.');
    return;
  }

  if (message.type === 'presence:join') {
    join(session, message.projectId, message.surfaceId);
    return;
  }

  if (message.type === 'presence:leave') {
    if (session.projectId === message.projectId) leave(session);
    return;
  }

  // Heartbeats and cursors only make sense inside the joined project.
  if (session.projectId !== message.projectId) {
    error(session.ws, 'FORBIDDEN', 'Join the project before sending presence updates.');
    return;
  }

  if (message.type === 'presence:heartbeat') {
    session.surfaceId = message.surfaceId;
    if (message.state && message.state !== session.state) {
      session.state = message.state;
      broadcast(session.projectId, {
        type: 'presence:updated',
        projectId: session.projectId,
        userId: session.user.id,
        state: session.state,
      });
    }
    return;
  }

  // cursor:leave fires when the pointer leaves this surface; remove it right away.
  if (message.type === 'cursor:leave') {
    session.surfaceId = message.surfaceId;
    broadcastCursorLeft(session.projectId, session.user.id, message.surfaceId, session);
    return;
  }

  // cursor:move broadcasts only to users looking at the same surface.
  session.surfaceId = message.surfaceId;
  const room = rooms.get(session.projectId);
  if (!room) return;
  const cursor: PresenceServerMessage = {
    type: 'cursor:moved',
    projectId: session.projectId,
    userId: session.user.id,
    displayName: session.user.name,
    cursorColor: session.cursorColor,
    surfaceId: message.surfaceId,
    x: message.x,
    y: message.y,
  };
  for (const peer of room.values()) {
    if (peer === session || peer.surfaceId !== message.surfaceId) continue;
    send(peer.ws, cursor);
  }
}

function connect(ws: WebSocket, req: IncomingMessage) {
  const url = new URL(req.url ?? '', 'http://localhost');
  const token = url.searchParams.get('token');
  const payload = token ? verifyToken(token) : null;
  const user = payload ? db.data.users.find((item) => item.id === payload.sub) : undefined;

  if (!user) {
    error(ws, 'FORBIDDEN', 'Your session has expired. Please sign in again.');
    ws.close(4401, 'Unauthorized');
    return;
  }

  const session: Session = {
    ws,
    user,
    projectId: null,
    surfaceId: null,
    cursorColor: colorFor(user.id),
    state: 'online',
    lastSeen: Date.now(),
  };
  sessions.add(session);

  ws.on('message', (data) => handleMessage(session, data.toString()));
  ws.on('close', () => {
    sessions.delete(session);
    leave(session);
  });
  ws.on('error', () => {
    sessions.delete(session);
    leave(session);
  });
  ws.on('pong', () => {
    session.lastSeen = Date.now();
  });
}

/** Attach the presence WebSocket to the HTTP server (path: /api/presence). */
export function attachPresence(server: Server) {
  if (wss) return;
  wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url ?? '', 'http://localhost');
    if (url.pathname !== '/api/presence') {
      socket.destroy();
      return;
    }
    wss!.handleUpgrade(req, socket, head, (ws) => {
      wss!.emit('connection', ws, req);
    });
  });

  wss.on('connection', connect);

  sweeper = setInterval(() => {
    const now = Date.now();
    for (const session of [...sessions]) {
      if (now - session.lastSeen > HEARTBEAT_TIMEOUT_MS) {
        leave(session);
        sessions.delete(session);
        try {
          session.ws.terminate();
        } catch {
          /* already closed */
        }
      } else {
        try {
          session.ws.ping();
        } catch {
          /* ignore */
        }
      }
    }
  }, SWEEP_INTERVAL_MS);
  sweeper.unref();
}

/** Drop every presence session for a project, e.g. after the project is deleted. */
export function evictProject(projectId: string) {
  const room = rooms.get(projectId);
  if (!room) return;
  for (const session of room.values()) {
    sessions.delete(session);
    session.projectId = null;
    session.surfaceId = null;
    error(session.ws, 'FORBIDDEN', 'You no longer have access to this project.');
    try {
      session.ws.close(4403, 'Access revoked');
    } catch {
      /* already closed */
    }
  }
  rooms.delete(projectId);
}

/** Drop presence for every project inside a group, e.g. after the group is deleted. */
export function evictGroup(groupId: string) {
  for (const project of db.data.projects.filter((item) => item.groupId === groupId)) {
    evictProject(project.id);
  }
}

/** Terminate one user's presence in every project of a group (removed or left). */
export function evictUserFromGroup(groupId: string, userId: string) {
  for (const project of db.data.projects.filter((item) => item.groupId === groupId)) {
    const room = rooms.get(project.id);
    const session = room?.get(userId);
    if (!room || !session) continue;
    room.delete(userId);
    sessions.delete(session);
    session.projectId = null;
    session.surfaceId = null;
    broadcast(project.id, { type: 'presence:left', projectId: project.id, userId }, session);
    if (room.size === 0) rooms.delete(project.id);
    error(session.ws, 'FORBIDDEN', 'You no longer have access to this project.');
    try {
      session.ws.close(4403, 'Access revoked');
    } catch {
      /* already closed */
    }
  }
}

/** Stop the sweeper and close every socket (used on shutdown and in tests). */
export function closePresence() {
  if (sweeper) clearInterval(sweeper);
  sweeper = null;
  for (const session of sessions) {
    session.projectId = null;
    session.surfaceId = null;
    try {
      session.ws.close(1001, 'Server shutting down');
    } catch {
      /* already closed */
    }
  }
  sessions.clear();
  rooms.clear();
  wss?.close();
  wss = null;
}
