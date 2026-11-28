# Kanbot MCP server

A [Model Context Protocol](https://modelcontextprotocol.io) server that lets
Claude manage Kanbot projects and todos through two transports:

| Transport | Use case | Entry point | Identity |
|---|---|---|---|
| **STDIO** | Claude Desktop on this machine | `src/mcp/index.ts` | Local account from `KANBOT_MCP_USER_EMAIL` / `KANBOT_MCP_USER_ID` |
| **Streamable HTTP** | Claude Web / remote clients | `/mcp` on the backend | The signed-in user's Kanbot JWT |

Both transports register the same 10 tools through `createKanbotMcpServer()` and
use the same JSON database (`DATA_FILE`, default `server/data/db.json`). The
HTTP transport is co-located with the REST API in `src/index.ts`, so a deployed
backend serves both `/api` and `/mcp` from one origin.

---

## Architecture

```text
STDIO (Claude Desktop)
┌────────────────┐   JSON-RPC over stdin/stdout   ┌──────────────────────────┐
│ Claude Desktop │ ─────────────────────────────> │ server/dist/mcp/index.js │
└────────────────┘                                └────────────┬─────────────┘
                                                               │ local account from env
                                                               │
Streamable HTTP (Claude Web)                                  │
┌────────────────┐   HTTPS    ┌──────────────────┐            │
│  claude.ai     │ ─────────> │ Kanbot backend   │            │
│                │            │ /api + /mcp      │            │
└────────────────┘            └────────┬─────────┘            │
                                       │ JWT user binding      │
                                       └──────────┬────────────┘
                                                  ▼
                                      src/mcp/tools/*.ts
                                      src/db/store.ts
                                                  │ atomic read/write
                                                  ▼
                                            DATA_FILE (db.json)
```

- **Transports:** STDIO for Claude Desktop; Streamable HTTP at `/mcp` for remote
  clients. The legacy HTTP+SSE transport and WebSockets are not used.
- **One factory:** both entry points call the same tool registration code. There
  is no duplicated CRUD logic.
- **Per-user HTTP sessions:** every MCP session captures the user resolved from
  its JWT. Later requests must carry a valid JWT for the same user.
- **Database:** both transports and the REST API use the same `DATA_FILE`. Keep
  that path on persistent storage in production.
- **Logging:** stdout is reserved for the protocol (critical under STDIO). All
  diagnostics go to **stderr**.

---

## Authentication and identity

### Streamable HTTP (per user)

Every `/mcp` request requires the user's Kanbot JWT:

```http
Authorization: Bearer <KANBOT_JWT>
X-Kanbot-MCP-Key: <KANBOT_MCP_API_KEY>   # only when the service key is configured
```

- The JWT is verified with the **same `JWT_SECRET` as the REST API**.
- The token's `sub` claim is resolved to a Kanbot user via `DATA_FILE`.
- `KANBOT_MCP_API_KEY` is optional and is **only** a service-level gate sent in
  `X-Kanbot-MCP-Key`. It is never treated as a user identity.
- Each `Mcp-Session-Id` is bound to the user who initialized it. Requests with a
  token for another user are rejected with `401`.
- The token is verified on **every** POST/GET/DELETE request, not just during
  initialization. Expired tokens return `401`; sign in again in the Kanbot UI
  and copy a fresh token.

The browser JWT is stored in `localStorage` under `auth-storage` → `state.token`.

### STDIO (one local account)

The local server has no browser session, so it uses an env-selected account:

1. `KANBOT_MCP_USER_EMAIL`: recommended, e.g. `demo@kanbot.dev`.
2. `KANBOT_MCP_USER_ID`: alternative UUID.
3. If neither is set: the only account, or the oldest account in a multi-user
   database (a warning is printed to stderr).

Reads return projects the account can see. Writes require project ownership;
group members get `FORBIDDEN`, matching the REST API.

---

## Deployment

Serve `/mcp` from the same backend process; do not run a second MCP service in
production. The backend `start` command (`node dist/index.js`) mounts the MCP
handler at `/mcp` before the Express app handles the rest.

Required environment on the backend:

```dotenv
NODE_ENV=production
PORT=4000
CLIENT_ORIGIN=https://YOUR-FRONTEND-ORIGIN
JWT_SECRET=<same-strong-secret-used-by-the-app>
JWT_EXPIRES_IN=7d
DATA_FILE=/persistent/path/db.json
# Optional service-level gate; clients send it as X-Kanbot-MCP-Key.
KANBOT_MCP_API_KEY=<long-random-secret>
```

On the frontend deployment set:

```dotenv
VITE_API_URL=https://YOUR-BACKEND-ORIGIN/api
```

Important: remove `npm run seed` from the production build command. Seeding
calls `db.reset()` and would wipe/recreate the production database on every
deploy. Use:

```bash
npm ci --include=dev && npm run build
```

with start command `npm start`.

The standalone HTTP entry point is still available for local development:

```bash
npm run mcp:http          # tsx
node dist/mcp/http.js     # after npm run build
```

It defaults to `127.0.0.1:3001/mcp`. `MCP_HTTP_HOST` / `MCP_HTTP_PORT` only
affect this standalone process; the co-located backend route uses `PORT`.

---

## Files

```text
server/
├── src/
│   ├── index.ts                 # mounts /mcp on the main backend server
│   ├── app.ts                   # Express /api app
│   ├── db/store.ts              # shared JSON store
│   └── mcp/
│       ├── index.ts             # STDIO entry point (env bootstrap)
│       ├── server.ts            # createMcpServer(getUser) + 10 tools
│       ├── http.ts              # createMcpHandler() + standalone server
│       ├── README.md            # this file
│       ├── tools/
│       │   ├── projects.ts      # 5 project tools
│       │   └── todos.ts         # 5 todo tools
│       ├── utils/
│       │   ├── bootstrap.ts     # cwd-independent DATA_FILE/.env
│       │   ├── context.ts       # GetActingUser + STDIO resolver
│       │   ├── data.ts          # queue, lock, reload, flush
│       │   ├── logger.ts        # stderr-only logger
│       │   ├── result.ts        # structured success/error results
│       │   └── validation.ts    # zod input/output schemas
│       └── __tests__/
│           ├── mcp.test.ts      # node:test + in-memory MCP client
│           └── http.test.ts     # real HTTP server + fetch + JWT users
├── data/db.json
└── package.json
```

---

## Tools

Exactly 10 tools, all with strict zod input schemas and declared output schemas.
Every successful result includes a readable JSON text block and
`structuredContent`, including an `actingUser` reference.

### Projects

| Tool | Description |
|---|---|
| `list_projects` | All visible projects, newest updated first, with todo counts, active sprint, group and access level. |
| `get_project` | One project by id. |
| `create_project` | Create a project (optional key, description, background, icon, group). |
| `update_project` | Patch name/key/description/background/icon; omitted fields are preserved. |
| `delete_project` | Delete a project **and its sprints and todos** (`confirm: true` required). |

### Todos

| Tool | Description |
|---|---|
| `list_todos` | Todos, optionally filtered by project, sprint, status, priority, type or text. |
| `get_todo` | One todo by id. |
| `create_todo` | Create a todo in a project; receives the next `KEY-n` number. |
| `update_todo` | Patch any todo field; moves between columns/sprints keep ordering valid. |
| `delete_todo` | Delete a todo permanently (`confirm: true` required). |

### Parameters

**`list_projects`**: no parameters.

**`get_project`**

| Field | Type | Required | Notes |
|---|---|---|---|
| `projectId` | UUID | yes | Kanbot project id. |

**`create_project`**

| Field | Type | Required | Notes |
|---|---|---|---|
| `name` | string | yes | 1–80 characters. |
| `key` | string | no | 2–6 letters; uppercased. Generated from the name when omitted. Must be unique per owner/group. |
| `description` | string | no | ≤ 500 characters; default `""`. |
| `background` | `bg-*` or `null` | no | A shipped background id, default `null`. |
| `icon` | enum | no | `layers`, `rocket`, `target`, `palette`, `code`, `book`, `bug`, `briefcase`, `sparkles`, `box`; default `layers`. |
| `groupId` | string or `null` | no | Optional group owned by the acting user; `null` creates a personal project (with an auto group, like the REST API). |

**`update_project`**

`projectId` plus **at least one** of `name`, `key`, `description`, `background`,
`icon` (same rules as create).

**`delete_project`**

| Field | Type | Required | Notes |
|---|---|---|---|
| `projectId` | UUID | yes | — |
| `confirm` | `true` | yes | Must be the boolean `true`. |

**`list_todos`**: all optional:

| Field | Type | Notes |
|---|---|---|
| `projectId` | UUID | Limit to one project. Omit to search every visible project. |
| `sprintId` | string | A sprint id, or the literal `"backlog"`. |
| `status` | string | A status id owned by the project (e.g. `todo`, `in_progress`). |
| `priority` | enum | `low`, `medium`, `high`, `urgent`. |
| `type` | enum | `task`, `story`, `bug`, `epic`, `enhancement`. |
| `search` | string | Case-insensitive match on key, title, description and labels (≤ 100 chars). |

**`get_todo`**

| Field | Type | Required |
|---|---|---|
| `todoId` | UUID | yes |

**`create_todo`**

| Field | Type | Required | Notes |
|---|---|---|---|
| `projectId` | UUID | yes | Project that owns the todo. |
| `title` | string | yes | 1–200 characters. |
| `description` | string | no | ≤ 5000 characters; default `""`. |
| `type` | enum | no | Default `task`. |
| `status` | string | no | Must be one of the project's board columns; default is its first column. |
| `priority` | enum | no | Default `medium`. |
| `storyPoints` | `1\|2\|3\|5\|8\|13` or `null` | no | Default `null`. |
| `labels` | string[] | no | ≤ 10 labels, each 1–30 characters; default `[]`. |
| `subtasks` | `{title, done?}[]` | no | ≤ 50 items, title ≤ 200 characters; server assigns stable ids. |
| `dueDate` | `YYYY-MM-DD` or `null` | no | Default `null`. |
| `sprintId` | string or `null` | no | Default `null` (backlog); must be an open sprint in the project. |

**`update_todo`**

`todoId` plus **at least one** of `title`, `description`, `type`, `status`,
`priority`, `storyPoints`, `labels`, `subtasks`, `dueDate`, `sprintId`.
Omitting `subtasks` preserves the existing checklist.

**`delete_todo`**

| Field | Type | Required | Notes |
|---|---|---|---|
| `todoId` | UUID | yes | — |
| `confirm` | `true` | yes | Must be the boolean `true`. |

Errors are returned as MCP tool errors (`isError: true`) with a code such as
`VALIDATION_ERROR`, `NOT_FOUND`, `FORBIDDEN`, `CONFLICT` or `INTERNAL_ERROR`.
The process never exits because of a bad tool call.

---

## Running the STDIO server locally

Build once (Claude Desktop launches the compiled entry point):

```bash
cd /absolute/path/to/Kanbot/server
npm install
npm run build
```

Start it manually over stdio (useful for debugging; it waits for JSON-RPC on
stdin, so a normal terminal will look idle):

```bash
node dist/mcp/index.js
```

For development with `tsx`:

```bash
npm run mcp
```

Do not add `console.log` to MCP code. Use the logger in
`src/mcp/utils/logger.ts` (stderr).

### Claude Desktop configuration (Ubuntu)

Config path: `~/.config/Claude/claude_desktop_config.json`.

```json
{
  "mcpServers": {
    "kanbot": {
      "command": "/usr/bin/node",
      "args": [
        "/absolute/path/to/Kanbot/server/dist/mcp/index.js"
      ],
      "env": {
        "KANBOT_MCP_USER_EMAIL": "demo@kanbot.dev"
      }
    }
  }
}
```

- Use the absolute path to `node` (`which node`) and to the compiled entry point.
- Set `KANBOT_MCP_USER_EMAIL` to the account Claude should act as.
- `DATA_FILE` may be added to `env` as an absolute path. It defaults to
  `server/data/db.json` resolved relative to the server folder.
- Quit Claude Desktop completely and reopen it after any config change.

---

## Streamable HTTP

### Claude Web connector

1. Sign in to Kanbot in the browser and copy the JWT from
   `localStorage` → `auth-storage` → `state.token`.
2. Open Claude → **Settings** → **Connectors** → **Add custom connector**.
3. Name it `Kanbot` and set the URL to the deployed backend origin plus `/mcp`,
   for example `https://kanbot-33fq.onrender.com/mcp`.
4. Choose **No sign in** and add request headers:

   | Header | Value |
   |---|---|
   | `Authorization` | `Bearer <your Kanbot JWT>` |
   | `X-Kanbot-MCP-Key` | `<KANBOT_MCP_API_KEY>` (only if configured on the backend) |

5. Start a new chat and ask "Use Kanbot to list my projects." You should see only
   that account's projects.

The JWT expires according to `JWT_EXPIRES_IN`; sign in again when a request
returns `401`.

### Standalone local server

For local testing only, run the separate HTTP process:

```bash
npm run mcp:http
```

Set `MCP_HTTP_HOST=127.0.0.1` and `MCP_HTTP_PORT=3001` in `server/.env`. Expose
it with an HTTPS tunnel if Claude needs to reach it:

```bash
ngrok http 3001
```

### Test with curl

All requests that expect a response need both content types in `Accept`.
Responses are SSE (`event: message` / `data: {...}`) by default.

```bash
export JWT='<your Kanbot JWT>'
export SERVICE_KEY='<KANBOT_MCP_API_KEY>'
export URL='https://YOUR-BACKEND-ORIGIN/mcp'

curl -sS -D /tmp/kanbot-mcp-headers -o /tmp/kanbot-init \
  -X POST "$URL" \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -H "Authorization: Bearer $JWT" \
  -H "X-Kanbot-MCP-Key: $SERVICE_KEY" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"curl","version":"1.0.0"}}}'

SESSION=$(awk 'tolower($1)=="mcp-session-id:" {print $2}' /tmp/kanbot-mcp-headers | tr -d '\r')

curl -s -o /dev/null -X POST "$URL" \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -H "Authorization: Bearer $JWT" \
  -H "X-Kanbot-MCP-Key: $SERVICE_KEY" \
  -H "Mcp-Session-Id: $SESSION" \
  -d '{"jsonrpc":"2.0","method":"notifications/initialized"}'

curl -sS -X POST "$URL" \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -H "Authorization: Bearer $JWT" \
  -H "X-Kanbot-MCP-Key: $SERVICE_KEY" \
  -H "Mcp-Session-Id: $SESSION" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"list_projects","arguments":{}}}' \
  | sed -n 's/^data: //p'

curl -i -X DELETE "$URL" \
  -H "Authorization: Bearer $JWT" \
  -H "X-Kanbot-MCP-Key: $SERVICE_KEY" \
  -H "Mcp-Session-Id: $SESSION"
```

Omit the `X-Kanbot-MCP-Key` header if no service key is configured.

Supported status codes: `200` for requests, `202` for notifications, `400` for
missing session IDs or malformed JSON-RPC, `401` for bad JWT/service key or a
session belonging to another user, `404` for unknown routes/sessions, `405` for
unsupported methods, `413` for bodies over 1 MiB, `503` when 100 sessions are
already open.

---

## Testing

The MCP suites use throwaway temp databases; neither modifies `data/db.json`.

```bash
cd /absolute/path/to/Kanbot/server
npm run test:mcp
npm run typecheck
npm run smoke      # REST API regression suite, also on a temp DB
npm run build
```

`mcp.test.ts` covers all 10 tools, CRUD lifecycles, validation, filtering,
concurrency, owner-only writes, misconfigured STDIO user, invalid JSON and
simulated write failures.

`http.test.ts` starts the real HTTP server and verifies:

- default host/port and `/mcp` path;
- optional service key behavior;
- `401` for missing, invalid and expired JWTs on POST/GET/DELETE;
- session initialization and exactly 10 advertised tools;
- CRUD tool calls acting as the JWT user;
- per-user project/todo isolation;
- session binding to the JWT user and rejection of other users;
- JWT verification on every request, not only initialization;
- multiple sessions, cleanup, unknown sessions/routes, SSE GET, `405`, parse
  errors, non-initialize requests and unknown methods.

---

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| HTTP `401` with `WWW-Authenticate: Bearer` | JWT missing, expired, signed with a different `JWT_SECRET`, or the user no longer exists. Copy a fresh JWT from the Kanbot UI. |
| HTTP `401` after a successful JWT check | Wrong/missing `X-Kanbot-MCP-Key` while `KANBOT_MCP_API_KEY` is configured. |
| HTTP `401` on a later request with the same session | The JWT belongs to a different user than the one that initialized `Mcp-Session-Id`. Reinitialize. |
| HTTP `404` from the connector | The endpoint path must be exactly `/mcp` on the backend origin. |
| `404 Session not found` | Session expired (30 min idle), backend restarted, or stale `Mcp-Session-Id`. Reconnect. |
| `400 Bad Request: no valid session ID` | A non-initialize request was sent without a session. Initialize first. |
| No projects appear | The JWT belongs to a different account, or MCP points at a different `DATA_FILE`. |
| `FORBIDDEN` | The acting user is a group member, not the project owner. Reads still work. |
| STDIO `No Kanbot user has the email "..."` | Set `KANBOT_MCP_USER_EMAIL` to an account that exists in `DATA_FILE`. |
| `Cannot find module .../dist/mcp/index.js` | Run `npm run build` in `server/`. |
| `EADDRINUSE` on port 3001 | Another local `mcp:http` process owns the port. In production the co-located route uses `PORT`, not 3001. |
| Changes disappear | Multiple processes are writing different snapshots. Keep REST and MCP on the same `DATA_FILE` and avoid concurrent writers. |

---

## Security notes

- The STDIO server has **no network listener**; it is reachable only by the
  client that launches it.
- Every `/mcp` request verifies the Kanbot JWT with the REST API's secret. Each
  session is bound to one user and capped at 100 active sessions, swept after
  30 minutes idle.
- `KANBOT_MCP_API_KEY` is optional and sent in `X-Kanbot-MCP-Key`; it is never
  used as user identity. Generate it with `openssl rand -hex 32` and treat it
  like a password.
- No tool accepts a file path. `DATA_FILE` comes from the environment only.
- All arguments are validated by strict zod object schemas; unknown fields,
  malformed UUIDs, wrong types and missing required fields are rejected before
  any domain code runs.
- Results include only Kanbot records visible to the JWT user. Password hashes,
  JWT secrets and environment values are never returned or logged.
- Delete tools require the literal boolean `confirm: true`.
- Writes enforce the same ownership rules as the REST API.

## Limitations

- STDIO and Streamable HTTP only. The legacy HTTP+SSE transport, WebSockets and
  OAuth are intentionally not implemented.
- HTTP sessions are in-memory: they do not survive a backend restart and are not
  shared across multiple backend instances.
- MCP tools do not include sprint management; todos can reference an existing
  open sprint through `sprintId` / `list_todos`.
- The JSON store is a single-writer design. Use persistent storage and keep one
  writer process where possible; it is not a transactional database.
