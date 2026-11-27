# Presence feature

Authenticated, project-scoped online presence and live cursors for shared
projects.

## Transport

The client derives the socket URL from `VITE_API_URL`:

```text
ws(s)://<api-host>/api/presence?token=<jwt>
```

The socket is opened only when the project has more than one member
(`isSharedProject(project)`). Owner-only projects never open a collaboration
socket. The client joins one project at a time and can change `surfaceId`
without reconnecting.

Messages are typed in `src/types/api.ts` (`PresenceClientMessage`,
`PresenceServerMessage`):

| Direction | Messages |
|---|---|
| Client → server | `presence:join`, `presence:heartbeat`, `cursor:move`, `cursor:leave`, `presence:leave` |
| Server → client | `presence:snapshot`, `presence:joined`, `presence:updated`, `presence:left`, `cursor:moved`, `cursor:left`, `presence:error` |

The server verifies membership on connect and on every join. Cursors are
broadcast only to clients on the same `surfaceId`; `cursor:leave` (or a surface
change) hides a remote cursor immediately. Presence and coordinates are held in
memory and are never persisted; emails are never sent.

## Behaviour

- **Heartbeat** every 15s; the server expires idle sessions after 35s.
- **Reconnect** with exponential backoff from 1s to a 30s cap (plus jitter),
  reset on success. `online`/`offline` browser events short-circuit the backoff.
- **Connection states** `connecting` / `live` / `reconnecting` / `offline`
  shown as a badge and in the roster.
- **Full roster** every project collaborator is listed, not just connected
  sessions: the roster merges `GET /projects/:projectId/members` with live
  presence, so offline members show as Offline in a muted colour.
- **Away** when `document.visibilityState === 'hidden'`.
- **Cursor throttle** 50ms (~20/s), coalescing the latest position.
- **Cursor TTL** 5s without movement; a sweep runs every second. Leaving the surface or switching surfaces hides the cursor immediately (`cursor:leave`).
- **Surface scoping** pages declare `backlog`, `board:<sprintId>`, `sprints` or
  `sprint:<id>` with `usePresenceSurface`.
- **Touch** the cursor overlay is hidden on coarse pointers; the roster stays.
- **Reduced motion** remote cursors jump instead of animating.
- **Privacy** the cursor layer is `aria-hidden` and `pointer-events-none`; it
  never intercepts clicks, drag-and-drop, scrolling or keyboard input.

## Files

- `context/presence-provider.tsx` — socket lifecycle, heartbeat, reconnect,
  throttling and state.
- `context/presence-context.ts` — context plus `usePresence` and
  `usePresenceSurface`.
- `components/presence-roster.tsx` — all project collaborators with
  Online/Away/Offline, plus the connection badge.
- `components/presence-surface.tsx` — normalizes pointer moves to `0..1`.
- `components/live-cursor-layer.tsx` — remote pointers with name labels.

## Limitations

- Rooms live in server memory, so multi-instance deployments need a shared
  pub/sub adapter.
- Only presence and cursors are synchronized; todo/sprint edits still use normal
  requests and cache invalidation.
