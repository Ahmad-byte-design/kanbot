# Kanbot MCP server

A [Model Context Protocol](https://modelcontextprotocol.io) server that lets
Claude manage Kanbot **projects** and **todos** through two transports:

| Transport | Use case | Entry point | Command |
|---|---|---|---|
| **STDIO** | Claude Desktop on this machine | `src/mcp/index.ts` | `npm run mcp` |
| **Streamable HTTP** | Claude Web via an ngrok tunnel | `src/mcp/http.ts` | `npm run mcp:http` |

Both transports call the same `createKanbotMcpServer()` factory and expose the
same 10 tools. They reuse the existing Express backend's JSON database
(`server/data/db.json`), record types and domain helpers. Neither starts Express
and neither creates a second database.

---

## Architecture

```text
STDIO (Claude Desktop)
┌────────────────┐   JSON-RPC over stdin/stdout   ┌──────────────────────────┐
│ Claude Desktop │ ─────────────────────────────> │ server/dist/mcp/index.js │
└────────────────┘                                └────────────┬─────────────┘
                                                               │
Streamable HTTP (Claude Web)                                   │
┌────────────────┐   HTTPS    ┌─────────┐   HTTP    ┌──────────▼─────────────┐
│  claude.ai     │ ─────────> │  ngrok  │ ────────> │ server/dist/mcp/http.js │
└────────────────┘            └─────────┘           │ POST/GET/DELETE /mcp    │
                                                    └──────────┬─────────────┘
                                                               │
                                              createKanbotMcpServer()
                                              src/mcp/tools/*.ts
                                              src/db/store.ts
                                                               │ atomic read/write
                                                               ▼
                                                  server/data/db.json
                                                               ▲
                                                               │
                                                  Express API (npm run dev)
```

- **Transports:** STDIO for Claude Desktop; Streamable HTTP at `/mcp` for remote
  clients. The legacy HTTP+SSE transport and WebSockets are not used.
- **One factory:** both entry points call the same tool registration code. There
  is no duplicated CRUD logic.
- **Process:** each transport is independent of the Express API and can run while
  the API is stopped.
- **Database:** the same `data/db.json`, the same `Data` shape and the same
  project/todo records. No schema changes and no second store.
- **Logging:** stdout is reserved for the protocol (critical under STDIO). All
  diagnostics go to **stderr**. Both entry points redirect accidental
  `console.log` calls to stderr.


### Write safety

The existing store writes with a temp file + rename, so a crash cannot leave a
half-written `db.json`. The MCP layer adds:

1. a single in-process queue for every tool call;
2. a cross-process `db.json.lock` file for writes;
3. a reload of the current file **before** each read and write.

Together these prevent file corruption and stop the MCP process from writing an
old snapshot over newer data. The JSON store is still designed for one writer at
a time: avoid heavy simultaneous writes from the Express API and Claude. The
atomic rename always protects file integrity.

---

## Files

```text
server/
├── src/
│   ├── db/store.ts                  # + reload()/filePath (shared store)
│   └── mcp/
│       ├── index.ts                 # STDIO entry point (env bootstrap)
│       ├── server.ts                # createKanbotMcpServer() + 10 tools
│       ├── http.ts                  # Streamable HTTP entry point + sessions
│       ├── README.md                # this file
│       ├── tools/
│       │   ├── projects.ts          # 5 project tools
│       │   └── todos.ts             # 5 todo tools
│       ├── utils/
│       │   ├── bootstrap.ts         # cwd-independent DATA_FILE/.env
│       │   ├── context.ts           # acting user resolution
│       │   ├── data.ts              # queue, lock, reload, flush
│       │   ├── logger.ts            # stderr-only logger
│       │   ├── result.ts            # structured success/error results
│       │   └── validation.ts        # zod input/output schemas
│       └── __tests__/
│           ├── mcp.test.ts          # node:test + in-memory MCP client
│           └── http.test.ts         # real HTTP server + fetch
├── data/db.json                     # unchanged database
└── package.json                     # + mcp / mcp:http / test:mcp scripts
```

TypeScript is used instead of `.js` because the whole backend is TypeScript
(`NodeNext`, ESM, `tsx` for development).

---

## Requirements

- Node.js **20+** (the project requires `>=20`; tested on Node 22).
- Claude Desktop for the STDIO transport, or Claude Web plus ngrok for the HTTP
  transport.
- Dependencies installed in `server/`:

```bash
cd /home/ahmad-al-hussien-al-hasan/Desktop/Productions/Kanbot/server
npm install
```

The only new dependency is `@modelcontextprotocol/sdk` (the official SDK). The
HTTP transport uses the SDK's `StreamableHTTPServerTransport` plus Node's
built-in `node:http`, so no Express server, CORS package or tunnel library is
added.

---

## Choosing the Kanbot account

Kanbot data is per user. Both transports act as one account:

1. `KANBOT_MCP_USER_EMAIL` — recommended, e.g. `demo@kanbot.dev`.
2. `KANBOT_MCP_USER_ID` — alternative UUID.
3. If neither is set: the only account, or the oldest account in a multi-user
   database (a warning is printed to stderr).

Set it in the Claude Desktop `env` block (STDIO), in the `server/.env` file
(both transports), or in the shell before `npm run mcp:http`:

```dotenv
KANBOT_MCP_USER_EMAIL=demo@kanbot.dev
```

Reads only return projects the account can see. Writes require the account to
own the project; a group member gets `FORBIDDEN`, matching the REST API.

---

## Tools

Exactly 10 tools, all with strict zod input schemas and declared output schemas.
Every successful result includes a readable JSON text block and
`structuredContent`.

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

**`list_projects`** — no parameters.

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

**`list_todos`** — all optional:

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
cd /home/ahmad-al-hussien-al-hasan/Desktop/Productions/Kanbot/server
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

---

## Claude Desktop configuration (Ubuntu)

Config path:

```text
~/.config/Claude/claude_desktop_config.json
```

Working configuration for this checkout:

```json
{
  "mcpServers": {
    "kanbot": {
      "command": "/usr/bin/node",
      "args": [
        "/home/ahmad-al-hussien-al-hasan/Desktop/Productions/Kanbot/server/dist/mcp/index.js"
      ],
      "env": {
        "KANBOT_MCP_USER_EMAIL": "demo@kanbot.dev"
      }
    }
  }
}
```

- `/usr/bin/node` is this machine's Node binary. If Claude Desktop cannot find
  `node`, use its absolute path (`which node`).
- The entry point is the **compiled** file. Run `npm run build` after changing
  MCP source.
- `KANBOT_MCP_USER_EMAIL` selects the Kanbot account. Change it to
  `ahmad@gmail.com` if that is the account you use in the app.
- `DATA_FILE` is optional. The MCP bootstrap resolves the default relative to
  `server/`, not the launch directory, so `/tmp` and `$HOME` both work. To use a
  different database, add `"DATA_FILE": "/absolute/path/to/db.json"` to `env`.

### Merging into an existing config

If `claude_desktop_config.json` already exists, keep every existing server and
add `kanbot` under `mcpServers`:

```json
{
  "mcpServers": {
    "existing-server": {
      "command": "...",
      "args": ["..."]
    },
    "kanbot": {
      "command": "/usr/bin/node",
      "args": [
        "/home/ahmad-al-hussien-al-hasan/Desktop/Productions/Kanbot/server/dist/mcp/index.js"
      ],
      "env": {
        "KANBOT_MCP_USER_EMAIL": "demo@kanbot.dev"
      }
    }
  }
}
```

Back up the file first:

```bash
cp ~/.config/Claude/claude_desktop_config.json \
   ~/.config/Claude/claude_desktop_config.json.bak
```

### Restart and verify

1. Quit Claude Desktop completely (tray → **Quit**, or **File → Exit**). Closing
   the window is not enough.
2. Reopen Claude Desktop.
3. Start a new chat and open the tools/connectors menu. `kanbot` should be listed
   with **10 tools**.
4. Ask:
   - “Use kanbot to list my projects.”
   - “Show the backlog todos for the Kanbot Web App project.”
   - “Create a todo called ‘Test MCP’ in the Kanbot Web App project.”
5. Check the Kanbot UI (refresh the page) to confirm the change is visible.

If the server does not appear, run the entry point manually and read stderr:

```bash
/usr/bin/node /home/ahmad-al-hussien-al-hasan/Desktop/Productions/Kanbot/server/dist/mcp/index.js
```

A healthy start prints something like this to stderr (and waits for input):

```text
[kanbot-mcp] ... INFO Kanbot MCP server ready on stdio (acting as demo@kanbot.dev).
```

MCP logs on Linux are under `~/.config/Claude/logs/`; Claude Desktop's
**Developer** settings also expose a log viewer.

---

## Remote transport: Streamable HTTP (Claude Web)

### STDIO vs Streamable HTTP

| | STDIO | Streamable HTTP |
|---|---|---|
| Client | Claude Desktop, same machine | Claude Web / any remote MCP client |
| Wire | JSON-RPC over stdin/stdout | JSON-RPC over HTTP `POST`/`GET`/`DELETE` |
| Endpoint | process pipes | `http://127.0.0.1:3001/mcp` (or the ngrok HTTPS URL) |
| Auth | OS process boundary; no token | `Authorization: Bearer $KANBOT_MCP_API_KEY` |
| Sessions | one process = one connection | stateful, `Mcp-Session-Id` per client |
| Start | `npm run mcp` | `npm run mcp:http` |

Claude Web cannot reach `localhost`. Run the HTTP server locally and expose it
with an HTTPS tunnel (ngrok below). The tunnel terminates TLS; the MCP server
still listens only on `127.0.0.1`.

### Configuration

Add to `server/.env` (ignored by git):

```dotenv
MCP_HTTP_HOST=127.0.0.1
MCP_HTTP_PORT=3001
KANBOT_MCP_API_KEY=replace-with-a-long-random-secret
```

Generate the key with:

```bash
openssl rand -hex 32
```

`KANBOT_MCP_API_KEY` is **required**. The server refuses to start without it,
logs only the key length (never the value), and returns `401 Unauthorized` for a
missing or wrong `Authorization: Bearer ...` header. To remove a key from a
terminal history, export it instead:

```bash
export KANBOT_MCP_API_KEY="$(openssl rand -hex 32)"
```

The acting account is still chosen by `KANBOT_MCP_USER_EMAIL` / `KANBOT_MCP_USER_ID`
(exactly as for STDIO). Permissions are the same: reads return visible projects,
writes require project ownership.

### Run

```bash
cd /home/ahmad-al-hussien-al-hasan/Desktop/Productions/Kanbot/server
npm run mcp:http          # development (tsx)
```

or, after `npm run build`:

```bash
node dist/mcp/http.js
```

A healthy start prints to stderr:

```text
[kanbot-mcp] ... INFO Kanbot MCP Streamable HTTP listening on http://127.0.0.1:3001/mcp
[kanbot-mcp] ... INFO Authentication: Authorization: Bearer <KANBOT_MCP_API_KEY> (64 chars loaded; value not logged).
```

Leave it running. `SIGINT`/`SIGTERM` closes every session and stops the listener.

### Test with curl

All requests that expect a response need both content types in `Accept`.
Responses are SSE (`event: message` / `data: {...}`) by default.

1. Without a token → `401`:

```bash
curl -i -X POST http://127.0.0.1:3001/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}'
```

2. Initialize and keep the `Mcp-Session-Id` response header:

```bash
curl -sS -D /tmp/kanbot-mcp-headers -o /tmp/kanbot-init \
  -X POST http://127.0.0.1:3001/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -H "Authorization: Bearer $KANBOT_MCP_API_KEY" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"curl","version":"1.0.0"}}}'

SESSION=$(awk 'tolower($1)=="mcp-session-id:" {print $2}' /tmp/kanbot-mcp-headers | tr -d '\r')
sed -n 's/^data: //p' /tmp/kanbot-init
```

3. Complete the handshake and list the tools:

```bash
curl -s -o /dev/null -X POST http://127.0.0.1:3001/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -H "Authorization: Bearer $KANBOT_MCP_API_KEY" \
  -H "Mcp-Session-Id: $SESSION" \
  -d '{"jsonrpc":"2.0","method":"notifications/initialized"}'

curl -sS -X POST http://127.0.0.1:3001/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -H "Authorization: Bearer $KANBOT_MCP_API_KEY" \
  -H "Mcp-Session-Id: $SESSION" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}' \
  | sed -n 's/^data: //p'
```

You should see the 10 tool names. A tool call uses the same shape:

```bash
curl -sS -X POST http://127.0.0.1:3001/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -H "Authorization: Bearer $KANBOT_MCP_API_KEY" \
  -H "Mcp-Session-Id: $SESSION" \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"list_projects","arguments":{}}}' \
  | sed -n 's/^data: //p'
```

4. End the session (`200 OK`, after which the id returns `404`):

```bash
curl -i -X DELETE http://127.0.0.1:3001/mcp \
  -H "Authorization: Bearer $KANBOT_MCP_API_KEY" \
  -H "Mcp-Session-Id: $SESSION"
```

Supported status codes: `200` for requests, `202` for notifications, `400` for
missing session IDs or malformed JSON-RPC, `401` for bad auth, `404` for unknown
routes/sessions, `405` for unsupported methods, `413` for bodies over 1 MiB,
`503` when 100 sessions are already open.

### Expose with ngrok

Install ngrok, authenticate once, then in a second terminal:

```bash
ngrok http 3001
```

Copy the `Forwarding` HTTPS URL, for example:

```text
https://a1b2-c3d4.ngrok-free.app -> http://localhost:3001
```

The MCP endpoint is:

```text
https://a1b2-c3d4.ngrok-free.app/mcp
```

Keep `npm run mcp:http` running in terminal 1 and `ngrok` in terminal 2. Free
ngrok URLs change on every restart, so update the connector when the URL changes.
No `ngrok` configuration file is required for this workflow.

> The server binds to `127.0.0.1`, so only the local ngrok agent can reach it.
> Do not change `MCP_HTTP_HOST` to `0.0.0.0` unless you intend to expose port
> 3001 directly, and keep the API key enabled either way.

### Connect Claude Web

1. Open [claude.ai](https://claude.ai) → **Settings** → **Connectors** →
   **Add custom connector** (the label may be “Add MCP server” depending on the
   rollout).
2. **Name:** `Kanbot`.
3. **Remote MCP server URL:** `https://YOUR-NGROK-DOMAIN/mcp`
4. Leave **Authentication** as **No sign in**.
5. Under **Request headers**, add:

   | Header | Value |
   |---|---|
   | `Authorization` | `Bearer YOUR_KANBOT_MCP_API_KEY` |

6. Save, then start a new chat and ask:
   - “Use Kanbot to list my projects.”
   - “Show the todos in the Kanbot Web App project.”
   - “Create a todo called ‘Test remote MCP’ in that project.”
7. Refresh the Kanbot UI to confirm the change is visible.

If the connector fails, verify the tunnel first:

```bash
curl -i https://YOUR-NGROK-DOMAIN/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -H "Authorization: Bearer $KANBOT_MCP_API_KEY"
```

A `400` with “no valid session ID” or “Server not initialized” means the tunnel
and auth are working; the client just has not initialized yet. A `401` means the
header is missing or the key does not match. A `404` usually means the path is
not exactly `/mcp`.

> ngrok's free browser interstitial applies to browser-like HTML requests, not
> to MCP JSON-RPC traffic. If a tool call is redirected to an HTML warning page,
> send the request with the `ngrok-skip-browser-warning: true` header as well.

---

## Testing

The MCP suite uses the official client over an in-memory transport. It never
touches `data/db.json` (it writes a fixture to an OS temp directory).

```bash
cd /home/ahmad-al-hussien-al-hasan/Desktop/Productions/Kanbot/server
npm run test:mcp
npm run typecheck
npm run smoke      # REST API regression suite, also on a temp DB
```

`test:mcp` covers:

- all 10 tools and their advertised output schemas;
- list → get → create → read → update → verify → delete → verify-absent for
  projects and todos;
- invalid UUIDs, missing records, missing required fields, wrong types;
- story-point and status validation, invalid sprint relationships;
- filtering by project, sprint, status, type and search;
- project deletion cascading todos and removing the auto group;
- 8 concurrent writes with unique todo keys;
- owner-only writes vs. group-member reads;
- a misconfigured acting user;
- invalid JSON in `db.json`;
- a simulated database write failure (the process keeps serving).

The HTTP suite (`src/mcp/__tests__/http.test.ts`) starts the real server on an
ephemeral port and verifies:

- default host/port (`127.0.0.1:3001`) and the `/mcp` path;
- startup refusal when `KANBOT_MCP_API_KEY` is empty;
- `401` for missing and invalid bearer tokens on POST/GET/DELETE;
- initialization, `Mcp-Session-Id` issuance and `notifications/initialized`;
- `tools/list` returning exactly the 10 tools;
- a full `create_todo` → `get_todo` → `update_todo` → `delete_todo` tool flow;
- two independent sessions and cleanup after `DELETE`;
- `404` for unknown sessions and unknown routes;
- the GET SSE stream;
- `405` for unsupported methods, `-32700` for invalid JSON, `-32000` for a
  non-initialize request without a session, and JSON-RPC errors for unknown
  methods.

Both suites use throwaway temp databases; neither modifies `data/db.json`.

Manual end-to-end check over real stdio:

```bash
cd /home/ahmad-al-hussien-al-hasan/Desktop/Productions/Kanbot/server
node --input-type=module -e "
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
const t = new StdioClientTransport({
  command: '/usr/bin/node',
  args: ['dist/mcp/index.js'],
  env: { ...process.env, KANBOT_MCP_USER_EMAIL: 'demo@kanbot.dev' }
});
const c = new Client({ name: 'check', version: '1.0.0' });
await c.connect(t);
console.log((await c.listTools()).tools.map(t => t.name).join(', '));
console.log((await c.callTool({ name: 'list_projects', arguments: {} })).structuredContent.count, 'projects');
await c.close();
"
```

---

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `SyntaxError: Unexpected token ... is not valid JSON` | Something wrote to stdout. Use stderr (`console.error` / `logger`) in MCP code. Remove third-party `console.log` calls. |
| Server not listed in Claude | Invalid JSON in the config, wrong absolute path, or Claude was not fully restarted. Validate with `node -e "JSON.parse(require('fs').readFileSync(process.env.HOME + '/.config/Claude/claude_desktop_config.json'))"`. |
| `spawn node ENOENT` | GUI apps may not inherit your shell `PATH`. Use `/usr/bin/node` or the output of `which node`. |
| `Cannot find module '.../dist/mcp/index.js'` | Run `npm run build` in `server/`. |
| `Cannot find package '@modelcontextprotocol/sdk'` | Run `npm install` in `server/`. |
| `No Kanbot user has the email "..."` | Set `KANBOT_MCP_USER_EMAIL` to an account that exists in `data/db.json`. |
| `Project not found` / `Todo not found` | Wrong id, or the configured account cannot see that record (personal projects are private). |
| `FORBIDDEN` | The account is a group member, not the project owner. Reads still work; only the owner can write. |
| `The Kanbot database is busy` | Another process holds `db.json.lock`. Wait a few seconds. If no Kanbot process is running, remove a stale `data/db.json.lock` (only when no process is writing). |
| `Cannot read the Kanbot database ... invalid JSON` | Restore `data/db.json` from a backup or re-seed (`npm run seed`). The MCP process reports the error but stays alive. |
| `EACCES` | The Claude Desktop user cannot read/write `server/data/db.json`. Fix permissions. |
| Changes disappear | The Express API holds its own in-memory snapshot and may write it later. Stop `npm run dev` while mutating through Claude, or let one process be the writer. File corruption is still prevented by atomic writes and the lock. |
| HTTP: `KANBOT_MCP_API_KEY is required` | Add the key to `server/.env` or export it before `npm run mcp:http`. The server deliberately refuses to run unauthenticated. |
| HTTP: `401 Unauthorized` | The `Authorization: Bearer <key>` header is missing, misspelled, or the key differs from `KANBOT_MCP_API_KEY`. Compare lengths, not values, in logs; keys are never logged. |
| HTTP: `EADDRINUSE` on port 3001 | Another process (possibly an older `mcp:http`) owns the port. Stop it, or set `MCP_HTTP_PORT` to another value and update the ngrok command. |
| HTTP: connection refused from Claude Web | `npm run mcp:http` or the ngrok tunnel is not running. `localhost` URLs never work in Claude Web; use the `https://...ngrok.../mcp` URL. |
| HTTP: ngrok URL stopped working | Free ngrok URLs change on every restart. Update the connector URL in Claude. |
| HTTP: `404` from the connector | The URL path must be exactly `/mcp` (for example `https://xxx.ngrok-free.app/mcp`), and the route is case-sensitive. |
| HTTP: `404 Session not found` | The session expired (30 min idle), the server restarted, or the client sent an old `Mcp-Session-Id`. Reconnect/re-initialize. |
| HTTP: `400 Bad Request: no valid session ID` | A non-initialize JSON-RPC request was sent without `Mcp-Session-Id`. Initialize first and send the returned session id on every later request. |
| HTTP: HTML ngrok warning page instead of JSON-RPC | Add the `ngrok-skip-browser-warning: true` request header in the connector. |
| HTTP: `413` | The JSON body exceeds 1 MiB. MCP arguments should be far smaller. |
| HTTP: `503 Too many open sessions` | 100 sessions are open. Restart the server or close old clients with `DELETE /mcp`. |

---

## Security notes

- The STDIO server has **no network listener**; it is reachable only by the
  client that launches it.
- The HTTP server binds to `127.0.0.1` by default and requires a bearer token on
  every `/mcp` request. Tokens are compared in constant time, never logged and
  never returned by a tool. Without `KANBOT_MCP_API_KEY` it refuses to start.
- Each HTTP agent session gets its own `McpServer`; sessions are capped at 100,
  removed on `DELETE`/transport close, and swept after 30 minutes idle.
- No tool accepts a file path. `DATA_FILE` comes from the environment only.
- All arguments are validated by strict zod object schemas; unknown fields,
  malformed UUIDs, wrong types and missing required fields are rejected before
  any domain code runs.
- Results include only Kanbot records. Password hashes, JWT secrets and other
  environment values are never returned or logged.
- Delete tools require the literal boolean `confirm: true`.
- Writes enforce the same ownership rules as the REST API.
- Keep `claude_desktop_config.json` and `server/.env` readable only by your user
  (`chmod 600`). Treat the API key like a password and rotate it if the ngrok
  URL or key is ever exposed.
- ngrok terminates TLS; the MCP server itself speaks plain HTTP on loopback.
  Anyone with both the tunnel URL and the API key can act as the configured
  Kanbot user, so stop ngrok when you are done.

## Limitations

- STDIO and Streamable HTTP only. The legacy HTTP+SSE transport, WebSockets and
  OAuth are intentionally not implemented.
- The HTTP transport is stateful and in-memory: sessions do not survive a
  restart, and it is intended for one local process behind one tunnel, not for
  horizontal scaling.
- Sprint tools are not exposed; todos can still reference an existing open
  sprint through `sprintId` / `list_todos`.
- The JSON store is a single-writer design. Use it for local, low-concurrency
  work; it is not a replacement for a transactional database.
- `list_projects` and `list_todos` return full records. Use filters to keep the
  result small when Claude does not need everything.
