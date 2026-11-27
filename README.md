<p align="center"><img src="design/logo/kanbot-logo.png" alt="Kanbot" width="360"></p>

# Kanbot

> **Your sprint board with an AI teammate.**
> A personal, full-stack todo app built around agile sprints — backlog → sprint → board — with an AI assistant that writes todos, plans sprints and summarises them.

Kanbot works for one person managing their own work and for a small team sharing projects. A student, a freelancer, or a developer on a side project keeps the useful part of agile (a prioritised backlog, short time boxes, a board) without the weight of Jira, and adds a small assistant for the writing and planning that usually costs time. Teams can create **groups**, invite existing Kanbot users, and collaborate on group projects.

Personal projects stay private to their owner. Group projects are shared with the group: the **Group Owner** has full control, while **Group Members** can view everything and update todo statuses. On group projects, an authenticated real-time channel shows who is viewing the project and renders teammates' live cursors on the board.

---

## Table of contents

- [Summary](#summary)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Screens and routes](#screens-and-routes)
- [Architecture](#architecture)
- [API overview](#api-overview)
- [Data model](#data-model)
- [AI modes: mock and real](#ai-modes-mock-and-real)
- [Learning resources](#learning-resources)
- [Design system and UX](#design-system-and-ux)
- [Accessibility](#accessibility)
- [PWA and offline behaviour](#pwa-and-offline-behaviour)
- [Internationalisation and RTL](#internationalisation-and-rtl)
- [Getting started](#getting-started)
- [Configuration](#configuration)
- [Scripts](#scripts)
- [Testing and verification](#testing-and-verification)
- [Project structure](#project-structure)
- [Documents and design assets](#documents-and-design-assets)
- [Known limitations and out of scope](#known-limitations-and-out-of-scope)

---

## Summary

Kanbot organises work in three layers:

1. **Project** — a container for one backlog, its sprints and its todos (for example “Mobile App Redesign”, key `MAR`).
2. **Backlog** — every todo not yet in a sprint, in priority order. Todos are identified by a key such as `KAN-12` and carry a type, priority, story points, labels, due date and status.
3. **Sprint** — a short time box with a goal and dates. A project has at most one **active** sprint. Starting a sprint opens a **board** with the columns **To Do → In Progress → In Review → Done**.

Around that core:

- **Groups** — shared workspaces with one owner and any number of members. A group can contain multiple projects; membership grants access to every project in the group. Personal projects remain private.
- **Real-time presence** — on group projects, an authenticated WebSocket shows who is online or away and broadcasts live cursors on the same board surface. Presence is ephemeral and never persisted.
- **AI assistant** — turn a feature description into draft todos, suggest which backlog items fit a capacity, write a sprint summary, or answer questions in a chat. The user always reviews and confirms; the AI never changes data on its own. Members get chat and saved summaries; only owners can run actions that save data.
- **Public landing page** — `/` introduces the product with feature, workflow and AI sections; guests get sign-in/register calls to action, signed-in visitors get straight-to-workspace links.
- **Learning resources** — for any todo, fetch curated articles, documentation and repositories about its topic, plus ready-made searches.
- **Timeline** — a read-only Gantt of sprint windows and todo due dates.
- **Configurable statuses** — each project owns its ordered board columns.
- **English and Arabic UI**, light and dark themes, responsive layout from tablet to wide desktop.

Both apps are **complete**: `server/` implements the Express API and `frontend/` implements every requirement in [`docs/REQUIREMENTS.en.md`](docs/REQUIREMENTS.en.md) plus the enhancements listed below.

---

## Features

### Authentication and session

| Feature | Details |
|---|---|
| Register | Name, email, password, confirmation. Client-side Zod validation; server `details[]` errors appear under the matching field. `409` on a duplicate email. |
| Log in | Email and password; `401` shows the server message above the form. |
| Stay logged in | The JWT is persisted in `localStorage` and validated with `GET /auth/me` behind a full-page loader on startup. |
| Log out | Clears the token and the TanStack Query cache, then returns to `/login`. |
| Route guards | Signed-out users are redirected to `/login?redirect=<page>`; signed-in users cannot open login/register. |
| Expired session | Any protected `401` clears the session and redirects to login with a “session expired” message. |
| Demo credentials | `npm run seed` creates two accounts (`demo@kanbot.dev` and `maya@kanbot.dev`, both `password123`) with two projects shared between them, backlogs and five sprints. The login page has a one-click demo filler. |

### Projects

- Responsive card grid with name, key, description, backlog count and active sprint.
- Create, edit and delete with confirmation; a duplicate key returns `409` under the key field.
- Optional 2–6 letter key, uppercased automatically; the server generates one from the name if blank.
- Changing a key only affects new todos — existing todo keys stay stable.
- Per-project accent colour, cover background and icon, chosen from bundled assets.
- A fixed, collapsible project rail on desktop and a slide-over drawer on mobile; the rail state persists in `localStorage`, and the page content scrolls independently of it.
- Live counters come from the server (`ProjectWithStats.stats`), never counted client-side.

### Groups and collaboration

- `/groups` lists every group the signed-in user owns or belongs to, with role, member count, project count and owner name.
- Create a group with a required name and optional description; the creator becomes the **Group Owner** and lands on its overview.
- `/groups/:groupId` shows the group's projects and members. Owners can rename or delete the group, add existing users by email, and remove members. Members can view the list and leave the group.
- Deleting a group requires confirmation and cascades to its projects, sprints, todos and memberships. Removing or leaving a group revokes access immediately, including open presence sessions.
- The project create/edit dialog offers a group selector for groups the user owns; personal projects stay available.
- Projects page cards and the workspace label group projects distinctly from personal ones.

**Permission matrix**

| Action | Group Owner | Group Member |
|---|---|---|
| View group, members, projects, backlog, todos, sprints and summaries | Yes | Yes |
| View online members and live cursors in an accessible group project | Yes | Yes |
| Edit/delete group; add/remove members | Yes | No |
| Create/edit/delete projects in the group | Yes | No |
| Create/edit/delete/reorder todos; move todos between backlog and sprints | Yes | No |
| Change only a todo's status | Yes | Yes |
| Create/edit/delete/start/complete sprints | Yes | No |
| Run AI generate/plan/summarize actions | Yes | No |
| Ask the AI assistant and read saved sprint summaries | Yes | Yes |
| Create/edit/delete personal projects and their data | Yes (owner) | No access |

Personal projects remain private to their owner; group membership never grants access to another user's personal projects. Authorization is enforced by the server on every protected route, not only by hiding controls in the UI.

### Backlog and todos

- Backlog grouped into status columns, ordered by the server’s global `order`.
- **Quick create**: type a title, press Enter, keep focus for the next one; Escape cancels.
- **Details dialog**: edit title, description, type, status, priority, story points, labels, due date and sprint, with unsaved-changes protection.
- **Delete** from the row menu or the details dialog, always after confirmation.
- **Reorder** by dragging the grip, with optimistic updates and rollback on failure.
- **Keyboard alternative**: “Move to top / bottom” in the card menu.
- **Search and filters** for key, title, description, labels, priority and type. When a filter is active, order actions are disabled with an explanation; status changes remain available.
- **Move between backlog and sprints** from the card menu or the details dialog.
- Due-date indicators (overdue / due soon) and story-point totals.
- Type and priority badges use icons plus colour, so colour is never the only signal.

### Sprints and board

- **Planned sprints** appear as collapsible sections above the backlog, with their todos, count and total points.
- Create, edit and delete planned sprints; deleting returns its todos to the backlog.
- **Start a sprint** with start/end dates (defaults: today and +14 days). Only one sprint can be active; the button is disabled with an explanation and the API also returns `409`.
- **Active board** with goal, dates, days remaining, dual progress (`donePoints / totalPoints` and `doneTodos / totalTodos`) and four counted columns.
- **Drag and drop** cards between and within columns with optimistic updates and rollback; a card menu mirrors every move for keyboard users.
- **Complete a sprint**: shows done/not-done counts and asks whether unfinished todos go to the backlog (default) or a planned sprint, with an optional AI summary.
- **History and reports**: all sprints with status and points; each report shows the completed snapshot (done, carried over, completion %) plus its saved AI summary.
- Completed sprints are read-only history and cannot receive todos.

### Presence and live cursors

- Group-project pages show a connection badge and a roster of present members (initials, Online/Away state). Personal projects do not show shared presence.
- The active sprint board and backlog render remote cursors as colored pointers with the member's name. The overlay uses `pointer-events: none`, so clicks, drag-and-drop, scrolling and keyboard input are unaffected.
- Cursor positions are normalized to `0..1` relative to the collaborative surface and are scoped by `surfaceId`, so a member on the backlog is never shown on someone else's sprint board.
- Movement is throttled to about 20 updates per second, stale cursors disappear after 5 seconds without movement, and the cursor overlay is hidden on coarse-pointer (touch) devices and when reduced motion is requested.
- The WebSocket is authenticated with the JWT and reconnects with exponential backoff (1s → 30s). The roster shows Live, Reconnecting or Offline; presence never blocks the rest of the app.
- Presence is in-memory only: cursor coordinates and online state are never written to the JSON store, and emails are never broadcast.

### AI assistant

- **Ask AI** drawer available on every project page, with quick actions, a message list, Markdown replies and a “thinking” indicator.
- **Generate todos**: describe a feature and an optional count (1–10); edit each draft’s title, type, priority and points; only checked drafts are bulk-saved.
- **Plan sprint**: enter capacity and an optional focus; review the suggested goal, selected todos, running total versus capacity and the reasoning before creating the sprint.
- **Summarise sprint**: on the board, the report, or after completing a sprint. The summary is saved on the sprint and can be regenerated.
- **States everywhere**: loading, disabled actions, server-message errors with retry, `429` rate-limit handling, and a “AI can make mistakes” disclaimer.
- The conversation lives in a Zustand store, survives closing the drawer, and resets on project switch or “New chat”. Chat is stateless: the whole conversation is posted each time.
- Messages render through a small safe Markdown component — never `dangerouslySetInnerHTML`.
- A **Mock AI** badge appears when the server has no API key.

### Learning resources (topic-aware)

Every todo can show a set of learning links matched to its subject:

- **`GET /api/todos/:todoId/analysis`** returns matched topic labels, up to six curated articles/docs/repos and three site-search links.
- Matching scores the todo’s title, description, labels and type against about 20 topic buckets: authentication/JWT, React, TypeScript, forms, data fetching, drag and drop, testing, accessibility, styling, performance, security, AI, databases, backend, DevOps, i18n, Markdown, animation, routing, search, dates, files, realtime and debugging.
- The catalogue is deterministic and offline, so it works in mock mode and never invents a dead URL.
- Available from the **card “…” menu → Find learning resources** on both the backlog and sprint board, and from a collapsible section in the details dialog.
- Results are cached per todo for five minutes (`Cache-Control: private, max-age=300`).

### Timeline

- Read-only Gantt at `/projects/:projectId/timeline`.
- Dated sprints become bars on a shared date axis; style and fill show planned/active/completed and progress.
- Todo due dates appear as markers on their sprint row; overdue markers are highlighted.
- A final **Backlog & unscheduled** row catches dated work outside a dated sprint.
- Today is marked; sprints without dates are listed below with a link to add them.
- Reuses cached sprint and todo data, so opening the page normally costs no request. Mirrors correctly in RTL.

### Custom statuses

- Each project owns an ordered list of statuses (name, colour, done flag).
- Add, rename, recolour, reorder, mark done or delete at `/projects/:projectId/statuses`.
- Deletion is blocked while todos still use a status, and a project always keeps at least one.
- The backlog, board, move menus and sprint completion all follow the live list.

### UX, theming and localisation

- **Light and dark mode** with a persisted choice and tokens for both themes.
- **Motion** for page transitions, modal/drawer entrances and staggered sections, skipped for `prefers-reduced-motion` and in tests.
- **English and Arabic** dictionaries with a persisted locale; Arabic sets `lang="ar"` and `dir="rtl"`. Localisation is frontend-only and never sent to the API.
- Consistent loading, empty and error states across every data view.
- Responsive from phone to wide desktop; the board shows up to 4 columns on large screens, 2 on tablets and 1 on phones, then scrolls horizontally for extra statuses.
- Installable **PWA**: native or guided iOS install, offline banner, cached app shell and an explicit “new version available” reload prompt.

---

## Tech stack

### Frontend (`frontend/`)

| Concern | Choice |
|---|---|
| UI | React 19 + TypeScript (strict) |
| Build | Vite 8 |
| Routing | React Router 8 |
| Server state | TanStack Query 5, feature-scoped query keys and cache helpers |
| Client state | Zustand 5 (persisted auth token, theme, locale, assistant conversation) |
| HTTP | Axios with one instance, auth and error interceptors |
| Forms and validation | Controlled forms + Zod 4 schemas |
| Styling | Tailwind CSS 4 with CSS-variable design tokens |
| Icons | `lucide-react` + inline SVG icons |
| Motion | `framer-motion` |
| Drag and drop | Native HTML5 drag events (no extra library) |
| Tests | Vitest + Testing Library + jsdom, with an Axios adapter mock |
| Component workshop | Storybook 10 |
| PWA | `vite-plugin-pwa` |

### Backend (`server/`)

| Concern | Choice |
|---|---|
| Runtime | Node.js 20+ |
| Framework | Express 5 + TypeScript (ESM) |
| Validation | Zod 4 schemas |
| Auth | JWT (`jsonwebtoken`) + scrypt password hashing with `timingSafeEqual` |
| Storage | JSON file database (`server/data/db.json`), created on first run |
| Hardening | `helmet`, CORS allow-list, request body limit, rate limiting on auth and AI routes |
| AI | Any OpenAI-compatible Chat Completions API, with a built-in offline mock |

The complete request/response contract lives in [`server/src/types/api.ts`](server/src/types/api.ts) and is mirrored in [`frontend/src/types/api.ts`](frontend/src/types/api.ts).

---

## Screens and routes

| Route | Screen |
|---|---|
| `/` | Public landing page (product, features, workflow, AI, CTAs) |
| `/login` | Log in |
| `/register` | Create an account |
| `/projects` | Project grid, create/edit/delete |
| `/groups` | Groups list, create group |
| `/groups/:groupId` | Group overview: projects, members, settings |
| `/projects/:projectId` | Redirects to the project’s backlog |
| `/projects/:projectId/backlog` | Backlog board plus planned-sprint shelf |
| `/projects/:projectId/board` | Active sprint board |
| `/projects/:projectId/timeline` | Project Gantt |
| `/projects/:projectId/sprints` | Sprint history |
| `/projects/:projectId/sprints/:sprintId` | Sprint report, todos and AI summary |
| `/projects/:projectId/statuses` | Status (column) management |
| `*` | Friendly 404 |

Modals and drawers layered on top: todo details, delete confirmations, AI generate/plan/summarise, start/complete sprint, the AI assistant drawer and the learning-resources dialog.

---

## Architecture

```
Kanbot/
├── server/          Express 5 + TypeScript API
├── frontend/        React 19 + TypeScript + Vite app
├── docs/            Requirements and implementation plan (EN + AR)
├── design/          Wireframes, logo and source design files
└── README.md
```

### Frontend layering

- `features/<area>/` — `components`, `hooks`, `pages`, `lib`, `schema`, `types`, `query-keys.ts`, `tests` and a feature `README.md`.
- `services/` — one module per resource (`auth`, `projects`, `todos`, `sprints`, `ai`, `assets`, `statuses`) built on a single Axios client.
- `components/ui/` — accessible primitives: `Button`, `TextField`, `TextareaField`, `SelectField`, `Alert`, `Modal`, `Drawer`, `ConfirmDialog`.
- `types/api.ts` — the API contract, copied from the server.
- `i18n/` — English and Arabic dictionaries plus a locale store.

Each feature owns its query keys, so cache invalidation stays local. Sprint keys are canonical in `features/sprints`; the backlog re-exports them so both features share one cache entry. Mutations update the cache synchronously where possible and invalidate dependent queries, so counters and lists stay in step.

For the full directory map, data flow, coding conventions and recipes, see [`frontend/ARCHITECTURE.md`](frontend/ARCHITECTURE.md).

### Backend layering

- `routes/` — thin Express routers per resource, mounted in `app.ts`; input validation with Zod.
- `services/` — board logic (ordering, statuses, moves, stats), group/project authorization (`access.service.ts`) and the learning-resource catalogue.
- `realtime/presence.ts` — authenticated WebSocket presence rooms, heartbeat expiry and cursor fan-out.
- `ai/` — assistant implementations (real LLM client + offline mock) behind one interface.
- `db/store.ts` — typed JSON store with serializers to the public API shapes.
- `middleware/` — JWT auth, validation, error handling, request logging.
- `lib/` — JWT, password hashing, typed errors.

Every route except `/health`, `/auth/register`, `/auth/login` and `/assets/*` requires `Authorization: Bearer <token>`.

---

## API overview

Base URL: `http://localhost:4000/api`. Errors always return `{ error: { code, message, details? } }`.

### Auth and health

| Method | Path | Result |
|---|---|---|
| GET | `/health` | `{ status, version, time }` |
| POST | `/auth/register` | **201** `{ user, token }` |
| POST | `/auth/login` | `{ user, token }` |
| GET | `/auth/me` | `{ user }` |

### Projects and statuses

| Method | Path | Result |
|---|---|---|
| GET | `/projects` | `{ projects: ProjectWithStats[] }` |
| POST | `/projects` | **201** `{ project }` |
| GET | `/projects/:projectId` | `{ project }` |
| PATCH | `/projects/:projectId` | `{ project }` |
| DELETE | `/projects/:projectId` | **204** |
| POST | `/projects/:projectId/statuses` | **201** `{ statuses }` |
| PATCH | `/projects/:projectId/statuses/:statusId` | `{ statuses }` |
| DELETE | `/projects/:projectId/statuses/:statusId` | `{ statuses }` |

### Groups and members

| Method | Path | Result |
|---|---|---|
| GET | `/groups` | `{ groups: GroupWithStats[] }` — owned and joined groups |
| POST | `/groups` | **201** `{ group }` |
| GET | `/groups/:groupId` | `{ group }` |
| PATCH | `/groups/:groupId` | `{ group }` (owner only) |
| DELETE | `/groups/:groupId` | **204** (owner only; cascades) |
| GET | `/groups/:groupId/members` | `{ members }` |
| POST | `/groups/:groupId/members` | **201** `{ member }` (owner only) |
| GET | `/groups/:groupId/projects` | `{ projects }` |
| DELETE | `/groups/:groupId/members/:userId` | **204** (owner only) |
| POST | `/groups/:groupId/leave` | **204** (member only) |

### Todos

| Method | Path | Result |
|---|---|---|
| GET | `/projects/:projectId/todos?sprintId=&status=&priority=&type=&search=` | `{ todos }` |
| POST | `/projects/:projectId/todos` | **201** `{ todo }` |
| POST | `/projects/:projectId/todos/bulk` | **201** `{ todos }` |
| GET | `/todos/:todoId` | `{ todo }` |
| GET | `/todos/:todoId/analysis` | `TodoAnalysisResponse` — curated resources + search links |
| PATCH | `/todos/:todoId` | `{ todo }` (owner only) |
| PATCH | `/todos/:todoId/status` | `{ todo }` — strict `{ status }` body; owners and members |
| POST | `/todos/:todoId/move` | `MoveTodoRequest` → `{ todo }` (owner only) |
| DELETE | `/todos/:todoId` | **204** |

### Sprints

| Method | Path | Result |
|---|---|---|
| GET | `/projects/:projectId/sprints` | `{ sprints }` |
| POST | `/projects/:projectId/sprints` | **201** `{ sprint }` |
| GET | `/sprints/:sprintId` | `{ sprint }` |
| GET | `/sprints/:sprintId/todos` | `SprintBoardResponse` `{ sprint, columns }` |
| PATCH | `/sprints/:sprintId` | `{ sprint }` |
| DELETE | `/sprints/:sprintId` | **204** (planned only) |
| POST | `/sprints/:sprintId/start` | `{ sprint }` |
| POST | `/sprints/:sprintId/complete` | `{ sprint }` |

### AI

| Method | Path | Result |
|---|---|---|
| GET | `/ai/status` | `{ mode: "mock" \| "ai", model }` |
| POST | `/projects/:projectId/ai/generate-todos` | `{ todos: DraftTodo[], source }` |
| POST | `/projects/:projectId/ai/plan-sprint` | `{ goal, todos, totalPoints, reasoning, source }` |
| POST | `/sprints/:sprintId/ai/summary` | `{ sprint, summary }` |
| POST | `/projects/:projectId/ai/chat` | `{ message, source }` |

### Presence (WebSocket)

Connect to `ws(s)://<api-host>/api/presence?token=<jwt>`, then exchange JSON messages:

| Direction | Message | Payload |
|---|---|---|
| Client → server | `presence:join` | `{ projectId, surfaceId }` |
| Client → server | `presence:heartbeat` | `{ projectId, surfaceId, state? }` |
| Client → server | `cursor:move` | `{ projectId, surfaceId, x, y }` (normalized `0..1`) |
| Client → server | `cursor:leave` | `{ projectId, surfaceId }` — pointer left the surface |
| Client → server | `presence:leave` | `{ projectId }` |
| Server → client | `presence:snapshot` | `{ projectId, members[] }` |
| Server → client | `presence:joined` / `presence:updated` / `presence:left` | member or `{ userId, state }` |
| Server → client | `cursor:moved` | `{ userId, displayName, cursorColor, surfaceId, x, y }` |
| Server → client | `cursor:left` | `{ userId, surfaceId }` — hide that remote cursor |
| Server → client | `presence:error` | `{ code, message }` |

Access is checked on connect and on every join. Heartbeats older than 35 seconds expire; cursors are fanned out only to the same `surfaceId`, and a `cursor:leave` (or a surface change) hides a remote cursor immediately. Presence and cursor coordinates are never persisted.

### Assets

| Method | Path | Result |
|---|---|---|
| GET | `/assets/backgrounds` | `{ backgrounds: AssetFile[] }` |
| GET | `/assets/:file` | Bundled image |

Error codes: `VALIDATION_ERROR` (400), `UNAUTHORIZED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `CONFLICT` (409), `RATE_LIMITED` (429), `AI_ERROR` (502), `INTERNAL_ERROR` (500).

Rotating the full endpoint list with requirement IDs is in [`docs/IMPLEMENTATION-PLAN.en.md`](docs/IMPLEMENTATION-PLAN.en.md); exact shapes are in [`server/src/types/api.ts`](server/src/types/api.ts).

---

## Data model

| Entity | Key fields |
|---|---|
| **User** | `id`, `name`, `email`, hashed password, `createdAt` |
| **Group** | `id`, `name`, `description`, `ownerId`, `createdAt` |
| **GroupMembership** | `groupId`, `userId`, `role` (`owner`/`member`), `addedAt` |
| **Project** | `id`, `name`, `key`, `description`, `groupId` (or null for personal), `background`, `icon`, ordered `statuses`, `stats`, computed `access` (`owner`/`member`) |
| **ProjectStatus** | `id`, `name`, `color`, `done`, `order` |
| **Todo** | `id`, `key`, `title`, `description`, `type` (`task`/`story`/`bug`), `status`, `priority` (`low`/`medium`/`high`/`urgent`), `storyPoints` (1/2/3/5/8/13 or null), `labels`, `dueDate`, `sprintId` (or null for backlog), `order`, timestamps |
| **Sprint** | `id`, `name`, `goal`, `startDate`, `endDate`, `status` (`planned`/`active`/`completed`), live `stats`, `completedStats`, saved `summary` |

Dates are ISO 8601 strings; date-only fields (`startDate`, `endDate`, `dueDate`) use `YYYY-MM-DD`.

Ordering rules:

- The backlog has one global `order` per project.
- Each sprint column has its own `order`, so a board move posts both `status` and `position`.
- `position` is the index in the target list **after** removing the dragged item. The server renumbers for you; clients never compute `order`.

---

## AI modes: mock and real

Every AI feature has two implementations behind the same interface:

| Mode | When | Behaviour |
|---|---|---|
| **Mock** (default) | `AI_API_KEY` is empty | Free, offline, rule-based. Every feature works; answers are deterministic. The UI shows a **Mock AI** badge. |
| **Real** | `AI_API_KEY` is set | Any OpenAI-compatible Chat Completions endpoint. Requires `AI_MODEL`. |

Supported providers are documented in [`server/.env.example`](server/.env.example): OpenRouter (free models), Groq, Google Gemini and a local Ollama instance. The server asks for structured JSON, validates it with Zod and falls back or errors cleanly if the model misbehaves. AI routes are rate-limited to 20 requests per minute per user.

---

## Learning resources

`GET /api/todos/:todoId/analysis` is intentionally **not** an LLM call. It maps a todo to a hand-curated catalogue so that:

- every link is a stable, well-known resource (no hallucinated URLs),
- the feature works offline and in mock mode,
- responses are cacheable and deterministic.

The response contains:

- `topics` — matched labels such as `"authentication and JWT"`,
- `resources` — up to six items tagged `article`, `docs`, `repo`, `video` or `search`, with a one-sentence reason,
- `searchLinks` — dev.to, GitHub and Stack Overflow searches for the exact todo.

The UI exposes it from the card menu and the details dialog. The code is in [`server/src/services/resources.service.ts`](server/src/services/resources.service.ts) and [`frontend/src/features/backlog/components/todo-resources-content.tsx`](frontend/src/features/backlog/components/todo-resources-content.tsx).

---

## Design system and UX

- **Tokens first.** `frontend/src/index.css` defines primitives → semantic tokens (`--background`, `--primary`, `--border`, `--sidebar`, …). Components never hard-code brand colours.
- **Theme-ready.** The `.dark` class swaps the token values; the theme store persists the choice and applies it before paint.
- **Project accents.** `.project-tone-*` overrides `--tone` / `--tone-soft`, so a project looks the same on cards, the rail and the board.
- **Semantic colour families.** Type, priority and status tags each have their own token family with soft backgrounds and readable foregrounds.
- **Motion with respect.** Framer Motion handles page transitions and overlays; `prefers-reduced-motion` disables animation, and tests skip exit animations.
- **Feedback.** Every mutation shows a loading state, success reflection in the cache, or an inline error. Destructive actions always confirm.
- **No blank screens.** Every data view has loading, empty and error states with a retry.

---

## Accessibility

- Semantic landmarks, headings and lists throughout.
- Every form field has a programmatic label; errors are associated with the field.
- Dialogs trap focus, close on Escape, restore focus on close and lock body scroll. The mobile drawer behaves the same way.
- Drag and drop always has a keyboard/menu equivalent (move to top/bottom, change status, move to sprint).
- Colour is never the only signal: type and priority also carry icons and text.
- Visible focus rings and AA-oriented contrast in both themes.
- Status messages use `role="status"` / `aria-live` where appropriate.

---

## PWA and offline behaviour

Kanbot installs as a Progressive Web App from the browser, with no app store.

| Piece | Behaviour |
|---|---|
| **Manifest** | Generated by `vite-plugin-pwa` at `/manifest.webmanifest`: name, short name, theme/background colours, `standalone` display, `any` orientation, language, app shortcuts and 192 px, 512 px and maskable 512 px icons. The installed app starts at `/projects`, not the marketing page. |
| **Service worker** | Workbox `generateSW` precaches the built app shell (JS, CSS, HTML, SVG, PNG, WOFF2), uses `/index.html` as the navigation fallback (API calls are excluded) and caches Google Fonts with stale-while-revalidate / cache-first strategies. |
| **Install button** | Uses the browser’s native `beforeinstallprompt` prompt where available. On iOS Safari, where that event does not exist, the same button opens numbered “Add to Home Screen” steps. Hidden once the app is installed or when the browser cannot install it. |
| **Update prompt** | The app uses `registerType: 'prompt'`. When a new service worker is waiting, a card offers **Reload** (activates the worker and refreshes) or **Later**; the app never reloads behind the user’s back. |
| **Offline banner** | Listens for `online`/`offline` events and explains that previously opened pages remain available while saving needs a connection. |
| **Offline-ready note** | A one-time, dismissible confirmation that the app shell has been cached for offline use. |
| **Where it lives** | `frontend/vite.config.ts` (build), `frontend/src/features/pwa/` (install store, hooks, install button, status toasts) and `frontend/src/main.tsx` (mounts the status surface and initialises the install listener). |

The PWA still needs the API for data: offline mode keeps the shell and any cached responses, but mutations require the server. Development mode deliberately disables the service worker so HMR is never served a stale cache; test the installable build with `npm run build && npm run preview`.

---

## Internationalisation and RTL

- English and Arabic dictionaries live in [`frontend/src/i18n/locales`](frontend/src/i18n/locales).
- A persisted locale store switches the app; Arabic sets `lang="ar"` and `dir="rtl"`.
- The layout uses logical properties (`ms-`, `me-`, `ps-`, `pe-`, inline-start offsets), so sidebars, menus and the timeline mirror correctly.
- Localisation is **frontend-only**; the API always speaks English and returns ISO dates.
- New copy is added to both dictionaries together.

---

## Getting started

### Prerequisites

- **Node.js 20+** (the server declares `engines.node >= 20`)
- npm (bundled with Node)
- No database service is required — the server creates a JSON file on first run.

### 1. Start the API

```bash
cd server
npm install
cp .env.example .env      # AI stays in free mock mode until you add a key
npm run seed              # optional demo data: demo@kanbot.dev / password123
npm run dev               # → http://localhost:4000/api/health
```

### 2. Start the app

In a second terminal:

```bash
cd frontend
npm install
cp .env.example .env      # VITE_API_URL=http://localhost:4000/api
npm run dev               # → http://localhost:5173
```

Open <http://localhost:5173>, register, or use the seeded demo account:

```
demo@kanbot.dev
password123
```

### 3. Production build

```bash
cd server   && npm run build && npm start
cd frontend && npm run build && npm run preview
```

Serve `frontend/dist/` and point `VITE_API_URL` at the deployed API. In production, set a real `JWT_SECRET` and an explicit `CLIENT_ORIGIN`.

---

## Configuration

### Server (`server/.env`)

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4000` | API port |
| `NODE_ENV` | `development` | Environment |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin(s), comma-separated |
| `JWT_SECRET` | dev placeholder | Token signing secret; must be set in production |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime |
| `DATA_FILE` | `./data/db.json` | JSON database path |
| `AI_API_KEY` | empty | Empty → mock AI; any value → real LLM |
| `AI_BASE_URL` | `https://openrouter.ai/api/v1` | OpenAI-compatible base URL |
| `AI_MODEL` | empty | Required when `AI_API_KEY` is set |
| `AI_TIMEOUT_MS` | `60000` | LLM request timeout |

### Frontend (`frontend/.env`)

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_URL` | `http://localhost:4000/api` | API base URL |

---

## Scripts

### Root

There is no root package manager script; run commands inside each app.

### `server/`

| Command | Purpose |
|---|---|
| `npm run dev` | Start with `tsx watch` and hot reload |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run the compiled server |
| `npm run typecheck` | TypeScript with no emit |
| `npm run seed` | Reset and seed demo data |
| `npm run smoke` | End-to-end API test against a throwaway database |

### `frontend/`

| Command | Purpose |
|---|---|
| `npm run dev` | Vite dev server with HMR |
| `npm run build` | Type-check and production build |
| `npm run preview` | Serve the production build |
| `npm run typecheck` | TypeScript project build |
| `npm run lint` | ESLint |
| `npm test` | Vitest (unit + flow tests) |
| `npm run storybook` | Storybook at port 6006 |
| `npm run build-storybook` | Static Storybook build |

---

## Testing and verification

```bash
# API: typecheck + 16-step end-to-end smoke test
cd server && npm run typecheck && npm run smoke

# App: typecheck, lint, 100+ tests and a production build
cd frontend && npm run typecheck && npm run lint && npm test && npm run build
```

What the tests cover:

- **Server smoke test** (`server/src/scripts/smoke.ts`): health, auth (guard/register/duplicate/login/me), projects, todos and filters, reorder, learning-resource analysis, sprint lifecycle, board moves, AI mock endpoints, completion and carry-over, cascading delete, groups (create/add member/member status-only access/removal/leave/cascade), and cross-user isolation.
- **Frontend**: Zod schemas, auth store and flow, the public landing page (guest and signed-in CTAs, English/Arabic copy), project flows, group flows, backlog flows (create, edit, delete, reorder, filters, status moves, resources), sprint flows, timeline logic and rendering, PWA status and install prompt, and the full AI flow (chat, generate, plan, summarise).
- **TypeScript** is strict in both apps; ESLint passes for the frontend.

---

## Project structure

```
Kanbot/
├── server/
│   ├── src/
│   │   ├── ai/                  # assistant service + OpenAI-compatible client + mock
│   │   ├── assets/              # bundled project backgrounds
│   │   ├── config/              # Zod-validated environment
│   │   ├── db/                  # typed JSON store and serializers
│   │   ├── lib/                 # JWT, password hashing, typed errors
│   │   ├── middleware/          # auth, validation, errors, request logging
│   │   ├── realtime/            # authenticated WebSocket presence + cursors
│   │   ├── routes/              # auth, groups, projects/statuses, todos, sprints, AI, assets
│   │   ├── scripts/             # seed and smoke test
│   │   ├── services/            # access control, board rules + learning-resource catalogue
│   │   ├── types/api.ts         # the API contract
│   │   ├── app.ts               # Express app wiring
│   │   └── index.ts             # HTTP entry point
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── App.tsx              # route table + session gate
│   │   ├── main.tsx             # providers, token wiring, 401 redirect
│   │   ├── index.css            # design tokens + Tailwind theme
│   │   ├── assets/              # icons, images
│   │   ├── components/          # UI primitives + motion + locale switcher
│   │   ├── features/
│   │   │   ├── landing/         # public marketing page, board mock, CTAs
│   │   │   ├── auth/            # login, register, guards, session store
│   │   │   ├── groups/          # group list, overview, members, dialogs
│   │   │   ├── projects/        # grid, shell, dialogs, statuses, backgrounds
│   │   │   ├── presence/        # WebSocket provider, roster, live cursor overlay
│   │   │   ├── backlog/         # board, cards, filters, details, resources
│   │   │   ├── sprints/         # planned shelf, board, history, reports
│   │   │   ├── timeline/        # Gantt chart and helpers
│   │   │   ├── ai/              # drawer, chat, generate, plan, summaries
│   │   │   ├── pwa/             # install store, install button, status toasts
│   │   │   └── theme/           # light/dark store and toggle
│   │   ├── i18n/                # EN + AR dictionaries and locale store
│   │   ├── lib/                 # shared helpers
│   │   ├── services/            # Axios client + per-resource APIs
│   │   ├── test/                # Vitest setup + API mock
│   │   └── types/api.ts         # copied API contract
│   ├── .env.example
│   └── package.json
│
├── docs/                        # requirements + implementation plan (EN/AR)
├── design/                      # 12 wireframes, logo set, source files
└── README.md
```

Each frontend feature folder contains its own `README.md` with implementation notes.

---

## Documents and design assets

| | English | العربية |
|---|---|---|
| Requirements | [REQUIREMENTS.en.md](docs/REQUIREMENTS.en.md) | [REQUIREMENTS.ar.md](docs/REQUIREMENTS.ar.md) |
| Implementation plan + API design | [IMPLEMENTATION-PLAN.en.md](docs/IMPLEMENTATION-PLAN.en.md) | [IMPLEMENTATION-PLAN.ar.md](docs/IMPLEMENTATION-PLAN.ar.md) |

API contract: [`server/src/types/api.ts`](server/src/types/api.ts)

Design:

- `design/wireframes/` — 12 greyscale wireframes covering the flow and every screen. They define content and layout, not visual design.
- `design/logo/` — icon and logo, SVG and PNG, light and dark, with and without the tagline.
- `design/kanbot.figcraft` (source) and `design/kanbot.fig` (experimental Figma export).

---

## Known limitations and out of scope

- **Single server process for presence.** Presence rooms are in memory, so a multi-instance deployment needs a shared pub/sub adapter; the JSON store also expects one process per data file.
- **Presence only, not full realtime sync.** The WebSocket synchronizes who is online and where their cursor is; todo/sprint edits still rely on normal requests and refetching.
- **No comments, mentions or assignees.** Groups add shared projects and roles, not a full issue tracker.
- **No ownership transfer, email invitations or notifications.** A group owner adds existing registered users by email and must delete a group rather than leave it.
- **JSON file storage.** Fine for small teams and local development; it is not a multi-process database.
- **No password reset or social login**, and no email delivery.
- **AI is non-streaming** and never edits data without confirmation.
- **No sub-tasks, epics, custom fields, attachments or notifications.**
- **Completed sprints are immutable history** — todos cannot be added or moved inside them.
- **Learning resources are a curated catalogue**, not a live web search. The bundled “Search …” links open the exact query on dev.to, GitHub and Stack Overflow.
- **Localisation is UI-only.** API messages and data stay in English.
- **Timeline is read-only** and shows sprint windows plus due dates, not dependencies or drag-to-reschedule.

The complete v1 out-of-scope list is in [`docs/REQUIREMENTS.en.md`](docs/REQUIREMENTS.en.md).
