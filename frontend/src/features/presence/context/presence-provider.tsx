import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { API_BASE_URL } from '../../../services/client';
import type {
  PresenceClientMessage,
  PresenceMember,
  PresenceServerMessage,
  PresenceState,
} from '../../../types/api';
import { useAuthSession } from '../../auth';
import {
  PRESENCE_CURSOR_SWEEP_MS,
  PRESENCE_CURSOR_THROTTLE_MS,
  PRESENCE_CURSOR_TTL_MS,
  PRESENCE_HEARTBEAT_MS,
  PRESENCE_RECONNECT_BASE_MS,
  PRESENCE_RECONNECT_MAX_MS,
} from '../constants/presence.constants';
import type {
  PresenceConnection,
  PresenceContextValue,
  PresenceCursor,
} from '../types/presence.types';
import { PresenceContext } from './presence-context';

const EMPTY_MEMBERS: PresenceMember[] = [];
const EMPTY_CURSORS: PresenceCursor[] = [];

/** `https://host/api` → `wss://host/api/presence?token=…`. */
function presenceUrl(token: string): string {
  const url = new URL(API_BASE_URL);
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.pathname = `${url.pathname.replace(/\/+$/, '')}/presence`;
  url.search = '';
  url.searchParams.set('token', token);
  return url.toString();
}

function readSelfState(): PresenceState {
  if (typeof document === 'undefined') return 'online';
  return document.visibilityState === 'hidden' ? 'away' : 'online';
}

interface PresenceProviderProps {
  projectId: string;
  /** Only group projects have collaborators; personal projects stay offline. */
  enabled: boolean;
  defaultSurfaceId?: string;
  children: ReactNode;
}

/**
 * Authenticated, project-scoped presence over a WebSocket.
 *
 * The socket reconnects with exponential backoff, heartbeats every 15s (the
 * server expires idle sessions after 35s), and marks the tab Away when it is
 * hidden. Cursor positions are throttled to ~20/s and never persisted.
 */
export function PresenceProvider({
  projectId,
  enabled,
  defaultSurfaceId = 'project',
  children,
}: PresenceProviderProps) {
  const { token, user } = useAuthSession();
  const active = enabled && Boolean(token);
  const [connectionState, setConnectionState] =
    useState<PresenceConnection>('connecting');
  const [memberState, setMemberState] = useState<PresenceMember[]>(EMPTY_MEMBERS);
  const [cursorMap, setCursorMap] = useState<Record<string, PresenceCursor>>({});
  const [selfState, setSelfState] = useState<PresenceState>(readSelfState);
  const [surfaceId, setSurfaceId] = useState(defaultSurfaceId);

  const surfaceRef = useRef(surfaceId);
  const wsRef = useRef<WebSocket | null>(null);
  const latestCursorRef = useRef<{ x: number; y: number } | null>(null);
  const lastCursorSentRef = useRef(0);
  const cursorFlushRef = useRef<number | null>(null);

  const changeSurface = useCallback((next: string) => {
    surfaceRef.current = next;
    setSurfaceId(next);
    setCursorMap({});
  }, []);

  const sendCursor = useCallback(
    (x: number, y: number) => {
      if (!active) return;
      latestCursorRef.current = { x, y };

      const flush = () => {
        cursorFlushRef.current = null;
        const latest = latestCursorRef.current;
        const socket = wsRef.current;
        if (!latest || !socket || socket.readyState !== WebSocket.OPEN) return;

        const message: PresenceClientMessage = {
          type: 'cursor:move',
          projectId,
          surfaceId: surfaceRef.current,
          x: latest.x,
          y: latest.y,
        };
        socket.send(JSON.stringify(message));
        lastCursorSentRef.current = Date.now();
      };

      const elapsed = Date.now() - lastCursorSentRef.current;
      if (elapsed >= PRESENCE_CURSOR_THROTTLE_MS) {
        flush();
      } else if (cursorFlushRef.current === null) {
        cursorFlushRef.current = window.setTimeout(
          flush,
          PRESENCE_CURSOR_THROTTLE_MS - elapsed,
        );
      }
    },
    [active, projectId],
  );

  const hideCursor = useCallback(() => {
    latestCursorRef.current = null;
    if (cursorFlushRef.current !== null) {
      window.clearTimeout(cursorFlushRef.current);
      cursorFlushRef.current = null;
    }
    if (!active) return;
    const socket = wsRef.current;
    if (socket?.readyState !== WebSocket.OPEN) return;
    const message: PresenceClientMessage = {
      type: 'cursor:leave',
      projectId,
      surfaceId: surfaceRef.current,
    };
    socket.send(JSON.stringify(message));
  }, [active, projectId]);

  // Socket lifecycle: connect, heartbeat, reconnect with backoff, clean up.
  useEffect(() => {
    if (!active || !token) return;

    let disposed = false;
    let socket: WebSocket | null = null;
    let reconnectTimer: number | undefined;
    let attempts = 0;
    let authFailed = false;

    const send = (message: PresenceClientMessage) => {
      if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
    };

    const sendHeartbeat = () => {
      const state = readSelfState();
      setSelfState(state);
      send({
        type: 'presence:heartbeat',
        projectId,
        surfaceId: surfaceRef.current,
        state,
      });
    };

    const handleMessage = (event: MessageEvent<string>) => {
      let message: PresenceServerMessage;
      try {
        message = JSON.parse(event.data) as PresenceServerMessage;
      } catch {
        return;
      }

      switch (message.type) {
        case 'presence:snapshot': {
          const ids = new Set(message.members.map((member) => member.userId));
          setMemberState(message.members);
          setCursorMap((current) =>
            Object.fromEntries(
              Object.entries(current).filter(([userId]) => ids.has(userId)),
            ),
          );
          break;
        }
        case 'presence:joined':
          setMemberState((current) => [
            ...current.filter((member) => member.userId !== message.member.userId),
            message.member,
          ]);
          break;
        case 'presence:updated':
          setMemberState((current) =>
            current.map((member) =>
              member.userId === message.userId
                ? { ...member, state: message.state }
                : member,
            ),
          );
          break;
        case 'presence:left':
          setMemberState((current) =>
            current.filter((member) => member.userId !== message.userId),
          );
          setCursorMap((current) => {
            if (!(message.userId in current)) return current;
            const next = { ...current };
            delete next[message.userId];
            return next;
          });
          break;
        case 'cursor:moved':
          setCursorMap((current) => ({
            ...current,
            [message.userId]: {
              userId: message.userId,
              displayName: message.displayName,
              cursorColor: message.cursorColor,
              x: message.x,
              y: message.y,
              updatedAt: Date.now(),
            },
          }));
          break;
        case 'cursor:left':
          setCursorMap((current) => {
            if (!(message.userId in current)) return current;
            const next = { ...current };
            delete next[message.userId];
            return next;
          });
          break;
        case 'presence:error':
          if (message.code !== 'VALIDATION_ERROR') {
            authFailed = true;
            setConnectionState('offline');
          }
          break;
      }
    };

    const scheduleReconnect = () => {
      if (disposed || authFailed) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setConnectionState('offline');
        return;
      }

      setConnectionState('reconnecting');
      const delay =
        Math.min(PRESENCE_RECONNECT_BASE_MS * 2 ** attempts, PRESENCE_RECONNECT_MAX_MS) +
        Math.random() * 250;
      attempts += 1;
      reconnectTimer = window.setTimeout(() => {
        if (!disposed) open();
      }, delay);
    };

    const open = () => {
      if (disposed) return;
      if (socket && socket.readyState <= WebSocket.OPEN) return;

      setConnectionState((current) => (current === 'live' ? current : 'connecting'));

      try {
        socket = new WebSocket(presenceUrl(token));
      } catch {
        scheduleReconnect();
        return;
      }
      wsRef.current = socket;

      socket.onopen = () => {
        attempts = 0;
        setConnectionState('live');
        send({ type: 'presence:join', projectId, surfaceId: surfaceRef.current });
      };
      socket.onmessage = handleMessage;
      socket.onclose = (event) => {
        socket = null;
        wsRef.current = null;
        if (disposed) return;
        if (authFailed || event.code === 4401 || event.code === 4403 || event.code === 4404) {
          authFailed = true;
          setConnectionState('offline');
          return;
        }
        scheduleReconnect();
      };
    };

    const handleOnline = () => {
      if (disposed || authFailed) return;
      attempts = 0;
      window.clearTimeout(reconnectTimer);
      open();
    };
    const handleOffline = () => setConnectionState('offline');

    open();
    const heartbeatTimer = window.setInterval(sendHeartbeat, PRESENCE_HEARTBEAT_MS);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', sendHeartbeat);

    return () => {
      disposed = true;
      window.clearTimeout(reconnectTimer);
      window.clearInterval(heartbeatTimer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', sendHeartbeat);

      if (socket?.readyState === WebSocket.OPEN) {
        socket.send(JSON.stringify({ type: 'presence:leave', projectId }));
      }
      socket?.close(1000, 'Component unmounted');
      socket = null;
      wsRef.current = null;

      setMemberState(EMPTY_MEMBERS);
      setCursorMap({});
      setConnectionState('offline');
    };
  }, [active, token, projectId]);

  // Re-join when the page changes its collaborative surface (backlog, board…).
  useEffect(() => {
    if (!active) return;
    const socket = wsRef.current;
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(
        JSON.stringify({
          type: 'presence:join',
          projectId,
          surfaceId,
        } satisfies PresenceClientMessage),
      );
    }
  }, [surfaceId, active, projectId]);

  // Drop cursors that stopped moving.
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => {
      const cutoff = Date.now() - PRESENCE_CURSOR_TTL_MS;
      setCursorMap((current) => {
        const next = Object.fromEntries(
          Object.entries(current).filter(([, cursor]) => cursor.updatedAt >= cutoff),
        );
        return Object.keys(next).length === Object.keys(current).length ? current : next;
      });
    }, PRESENCE_CURSOR_SWEEP_MS);
    return () => window.clearInterval(timer);
  }, [active]);

  // Clear any pending cursor flush on unmount.
  useEffect(
    () => () => {
      if (cursorFlushRef.current !== null) window.clearTimeout(cursorFlushRef.current);
    },
    [],
  );

  const cursors = useMemo(
    () => Object.values(cursorMap).sort((a, b) => a.userId.localeCompare(b.userId)),
    [cursorMap],
  );

  const value: PresenceContextValue = {
    enabled: active,
    connection: active ? connectionState : 'offline',
    members: active ? memberState : EMPTY_MEMBERS,
    cursors: active ? cursors : EMPTY_CURSORS,
    ownUserId: user?.id ?? null,
    selfState,
    surfaceId,
    setSurface: changeSurface,
    sendCursor,
    hideCursor,
  };

  return <PresenceContext.Provider value={value}>{children}</PresenceContext.Provider>;
}
