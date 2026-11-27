# Kanbot frontend — architecture and developer guide

This document explains **how the frontend is organised and how the code is
written**. It is the companion to [`README.md`](README.md) (features and
requirements) and the per-feature READMEs under `src/features/*/README.md`
(behaviour and edge cases).

Read this first if you are:

- new to the codebase and need a map;
- adding a page, query, mutation, dialog or translation;
- reviewing a change and want to know which layer it belongs to.

---

## 1. Stack at a glance

| Concern      | Choice                             | Notes                                           |
| ------------ | ---------------------------------- | ----------------------------------------------- |
| Build tool   | Vite 8                             | `vite.config.ts` also configures the PWA        |
| UI           | React 19                           | Function components, hooks only                 |
| Language     | TypeScript 6                       | Type-only imports, `noEmit` via `tsc -b`        |
| Routing      | React Router 8 (`react-router`)    | Central route table in `src/App.tsx`            |
| Server state | TanStack Query 5                   | One `query-keys.ts` per feature                 |
| Client state | Zustand 5                          | Session token, theme, locale, assistant, toasts |
| HTTP         | Axios                              | One instance in `src/services/client.ts`        |
| Forms        | Controlled React state + Zod 4     | No form library                                 |
| Styling      | Tailwind CSS 4 + CSS variables     | Design tokens in `src/index.css`                |
| Animation    | Framer Motion                      | Respects `prefers-reduced-motion`               |
| Icons        | Lucide, wrapped once               | Import from `src/assets/icons`                  |
| Tests        | Vitest 5 + Testing Library + jsdom | Plus a Storybook browser project                |
| PWA          | `vite-plugin-pwa` / Workbox        | In-app update prompt                            |

The exact versions are in [`package.json`](package.json).

---

## 2. Run it, build it, test it

```bash
cd frontend
npm install
cp .env.example .env          # VITE_API_URL=http://localhost:4000/api
npm run dev                   # http://localhost:5173
```

Start the API first (see the root README).

| Script                    | What it does                                                       |
| ------------------------- | ------------------------------------------------------------------ |
| `npm run dev`             | Vite dev server with HMR                                           |
| `npm run build`           | `tsc -b` then `vite build`                                         |
| `npm run typecheck`       | TypeScript project build only                                      |
| `npm run lint`            | ESLint flat config                                                 |
| `npm test`                | Vitest (`vitest run`)                                              |
| `npm run preview`         | Serve the production build (needed to exercise the service worker) |
| `npm run storybook`       | Storybook on port 6006                                             |
| `npm run build-storybook` | Static Storybook build                                             |

`VITE_API_URL` is the only required environment variable. It defaults to
`http://localhost:4000/api` when missing.

---

## 3. Boot sequence

The entry chain is deliberately small:

```
index.html
└── src/main.tsx                 providers + global wiring
    └── src/App.tsx              session gate + route table
        └── feature page         src/features/<feature>/pages/*
            └── components       page composition
                └── hooks        TanStack Query reads/writes
                    └── services axios request helpers
                        └── services/client.ts → Express API
```

`src/main.tsx` does five things **before** rendering:

1. `initializeTheme()` reads the persisted theme and applies `.dark`.
2. `initializeLocale()` applies `lang` and `dir` (`ltr` / `rtl`).
3. `initializeInstallPrompt()` captures `beforeinstallprompt` once.
4. `configureTokenGetter(...)` tells the API client how to read the Zustand
   token, avoiding a circular import between services and stores.
5. `setUnauthorizedHandler(...)` installs the global 401 policy.

Then it mounts:

```tsx
<StrictMode>
  <QueryClientProvider client={queryClient}>
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <PwaStatus />
        <App />
      </BrowserRouter>
    </MotionConfig>
  </QueryClientProvider>
</StrictMode>
```

`App.tsx` adds the session gate and the global `<Toaster />`:

- `useAuthBootstrap()` validates a persisted token with `GET /auth/me`.
- While it checks, a `FullPageLoader` is shown.
- A non-401 bootstrap failure renders `SessionError` with retry / sign out.
- Only then are the routes rendered.

### Global 401 policy

`services/client.ts` normalises every failed request into an `ApiError`. A 401
on any protected request calls the handler registered in `main.tsx`, which:

1. clears the Zustand session;
2. clears the whole TanStack Query cache;
3. redirects to `/login?redirect=<current path>&expired=1`.

`/auth/login` and `/auth/register` are excluded, because a wrong password
legitimately returns 401 without ending the session.

---

## 4. Directory structure

### 4.1 Top level

```text
frontend/
├── index.html              # app shell, fonts, PWA meta tags
├── vite.config.ts          # React, Tailwind, PWA manifest + Workbox
├── vitest.config.ts        # jsdom project + Storybook browser project
├── tsconfig.json           # project references
├── tsconfig.app.json       # browser app compiler options
├── tsconfig.node.json      # config-file compiler options
├── eslint.config.js        # ESLint flat config
├── .storybook/             # Storybook config
├── public/                 # static icons and PWA images
├── scripts/                # one-off tooling (PWA icon generation)
└── src/                    # application code
```

### 4.2 `src/` map

```text
src/
├── main.tsx                # providers, theme/locale/PWA bootstrap, 401 policy
├── App.tsx                 # session gate, route table, global Toaster
├── index.css               # design tokens, Tailwind theme, tone/rich-text CSS
│
├── components/             # app-wide UI, not owned by one feature
│   ├── ui/                 # Button, fields, Modal, Drawer, Alert, rich text
│   ├── toast/              # toast store + single Toaster
│   ├── motion/             # PageTransition
│   ├── account-menu.tsx    # avatar menu: theme, language, sign out
│   └── locale-switcher.tsx
│
├── features/               # vertical slices, one folder per product area
│   ├── landing/
│   ├── auth/
│   ├── projects/
│   ├── backlog/
│   ├── sprints/
│   ├── timeline/
│   ├── ai/
│   ├── presence/
│   ├── pwa/
│   └── theme/
│
├── i18n/                   # dictionaries, translation hook, locale store
├── lib/                    # shared pure helpers (Zod errors, rich text)
├── pages/                  # app-level pages (404)
├── services/               # axios client + one file per API resource
├── test/                   # Vitest setup + in-memory API adapter
├── types/api.ts            # the server contract, copied into the client
├── assets/                 # icons and images
└── stories/                # Storybook starter stories
```

### 4.3 What each shared folder is for

| Folder              | Put here                                                               | Do not put here                      |
| ------------------- | ---------------------------------------------------------------------- | ------------------------------------ |
| `components/ui`     | Reusable, feature-agnostic primitives (`Button`, `Modal`, `TextField`) | Project, todo or sprint logic        |
| `components` (root) | App chrome used by several features (`AccountMenu`, `LocaleSwitcher`)  | One-off feature widgets              |
| `services`          | Transport only: URL, method, request/response types                    | React state, caching, UI messages    |
| `lib`               | Small pure helpers with no React dependency                            | Components, hooks, API calls         |
| `types/api.ts`      | Request/response types shared with the server                          | View models that belong to a feature |
| `i18n`              | Dictionaries, `useTranslation`, locale persistence                     | Feature-specific business logic      |
| `assets/icons`      | The icon barrel (`src/assets/icons/index.tsx`)                         | Feature-specific illustrations       |
| `test`              | Test setup and the axios adapter mock                                  | Product code                         |

### 4.4 Feature anatomy

A feature is a vertical slice. Not every folder exists in every feature; add
one only when it has a real job.

```text
features/<feature>/
├── components/       # presentational and feature-specific UI
├── constants/        # limits, labels, copy, style maps
├── context/          # React context when prop-drilling would be worse
├── guards/           # route guards (auth only)
├── hooks/            # one hook per query or mutation
├── lib/              # pure helpers: dates, cache maths, status metadata
├── pages/            # route-level composition
├── schema/           # Zod schemas for forms and payloads
├── store/            # Zustand stores (client state only)
├── tests/            # flow tests + schema/lib unit tests
├── types/            # feature-local view models
├── index.ts          # public surface of the feature
├── query-keys.ts     # TanStack Query keys for this feature
└── README.md         # behaviour, requirements and edge cases
```

Dependency direction:

```
pages → components → hooks → services → services/client
  │         │          │
  └─────────┴──────────┴──→ lib / constants / types / i18n / components/ui
```

Rules that keep the slices healthy:

- A page reads route params and composes the feature.
- Components receive data and callbacks as props; they do not fetch directly.
- Hooks own queries and mutations; components call hooks.
- Services only speak HTTP; they never import React, stores or components.
- `lib` is pure and testable; it never imports hooks or components.
- `index.ts` is the feature's public surface. Cross-feature imports usually go
  through it; a page may import a specific shared helper when that is clearer
  (for example `projects/lib/project-access`).
- The canonical query keys live in the feature that owns the resource. The
  backlog re-exports sprint keys so both features share one cache entry.

### 4.5 Feature catalog

| Feature    | Owns                                                    | Main routes                                                                                            |
| ---------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `landing`  | Public marketing page and its sections                  | `/`                                                                                                    |
| `auth`     | Register, login, session bootstrap, guards, token store | `/login`, `/register`                                                                                  |
| `projects` | Project list, workspace shell, members, custom statuses | `/projects`, `/projects/:projectId/statuses`                                                           |
| `backlog`  | Todos outside sprints, quick create, filters, details   | `/projects/:projectId/backlog`                                                                         |
| `sprints`  | Planned shelf, active board, sprint history and report  | `/projects/:projectId/board`, `/projects/:projectId/sprints`, `/projects/:projectId/sprints/:sprintId` |
| `timeline` | Read-only Gantt of sprints and due dates                | `/projects/:projectId/timeline`                                                                        |
| `ai`       | Assistant drawer, generate/plan/summarize dialogs       | Hosted inside project pages                                                                            |
| `presence` | WebSocket roster and live cursors                       | Mounted by `ProjectShell`                                                                              |
| `pwa`      | Install button, update prompt, offline banner           | Global (`PwaStatus`)                                                                                   |
| `theme`    | Light/dark store and toggle                             | Global                                                                                                 |

`i18n` is shared infrastructure, not a feature folder.

---

## 5. Runtime data flow

### 5.1 Three kinds of state

| State              | Tool                     | Examples                                                  | Persistence                           |
| ------------------ | ------------------------ | --------------------------------------------------------- | ------------------------------------- |
| Server state       | TanStack Query           | Projects, todos, sprints, AI status                       | Query cache, refetched on demand      |
| Session / UI state | Zustand                  | Auth token, theme, locale, assistant conversation, toasts | Only token/theme/locale are persisted |
| Form / local state | `useState`, `useReducer` | Field values, open dialogs, filters, drag state           | Lives with the component              |

The important boundary: **server data belongs to TanStack Query**. Do not copy
a project, todo or sprint into a Zustand store and keep it in sync by hand.
Zustand is for state the server does not own.

### 5.2 Reads

Reads follow the same three-file shape:

```ts
// services/todos.ts — transport
listBacklog(projectId: string): Promise<TodoListResponse> {
  return request<TodoListResponse>('GET', `/projects/${projectId}/todos?sprintId=backlog`);
}
```

```ts
// features/backlog/query-keys.ts — cache identity
export const todoKeys = {
  all: ["todos"] as const,
  backlog: (projectId: string) =>
    [...todoKeys.all, "backlog", projectId] as const,
};
```

```ts
// features/backlog/hooks/use-backlog.ts — React binding
export function useBacklog(projectId: string | undefined) {
  return useQuery<TodoList>({
    queryKey: todoKeys.backlog(projectId ?? ""),
    queryFn: async () =>
      (await todosService.listBacklog(projectId as string)).todos,
    enabled: Boolean(projectId),
  });
}
```

Conventions visible here:

- One hook per query, named `use<Thing>`.
- The query key comes from `query-keys.ts`, never an inline array.
- Route params can be `undefined`; the query is disabled until they exist.
- The service returns the API envelope; the hook selects the part the UI wants.

### 5.3 Writes

Simple mutations call the service and update or invalidate the cache:

```ts
export function useLogin() {
  const queryClient = useQueryClient();
  const signIn = useAuthStore((state) => state.signIn);

  return useMutation({
    mutationFn: (input: LoginInput) => authService.login(input),
    onSuccess: ({ token, user }) => {
      queryClient.clear();
      signIn(token, user);
    },
  });
}
```

Writes that must feel instant use the **optimistic** pattern. The previous
cache value is stored in the mutation context and restored on failure:

```ts
return useMutation<Todo, unknown, MoveTodoInput, MoveContext>({
  mutationFn: async ({ todoId, position }) =>
    (await todosService.move(todoId, { position })).todo,
  onMutate: async ({ todoId, position }) => {
    await queryClient.cancelQueries({ queryKey: key });
    const previous = queryClient.getQueryData<Todo[]>(key);
    if (previous)
      queryClient.setQueryData<Todo[]>(
        key,
        reorderTodos(previous, todoId, position),
      );
    return { previous };
  },
  onError: (_error, _variables, context) => {
    if (context?.previous)
      queryClient.setQueryData<Todo[]>(key, context.previous);
  },
  onSuccess: (todo) => {
    // The server clamps positions and renumbers; re-sync from its answer.
    queryClient.setQueryData<Todo[]>(key, (todos) =>
      syncBacklogTodo(todos, todo, projectId),
    );
  },
});
```

### 5.4 Cache invalidation

Counters are not stored in the backlog. They come from the project detail,
project list and sprint stats. Every todo mutation therefore invalidates the
same dependants through `lib/backlog-cache.ts`:

```ts
export function invalidateTodoDependents(
  queryClient: QueryClient,
  projectId: string,
) {
  void queryClient.invalidateQueries({
    queryKey: projectKeys.detail(projectId),
  });
  void queryClient.invalidateQueries({ queryKey: projectKeys.list() });
  void queryClient.invalidateQueries({
    queryKey: sprintKeys.project(projectId),
  });
  void queryClient.invalidateQueries({ queryKey: todoKeys.project(projectId) });
}
```

When you add a mutation, ask: _which cached screens show a number that this
change affects?_ Invalidate those. Do not invalidate everything by default.

### 5.5 Errors

There is one error type and three presentation helpers:

| Helper                           | Where                     | Use                                       |
| -------------------------------- | ------------------------- | ----------------------------------------- |
| `ApiError`                       | `services/client.ts`      | `status`, `code`, `details[]`             |
| `errorMessage(error, fallback?)` | `services/client.ts`      | Text for an alert or empty state          |
| `fieldErrors(error)`             | `services/client.ts`      | Server `details[]` → `{ field: message }` |
| `zodFieldErrors(error)`          | `lib/zod-field-errors.ts` | Zod issues → `{ field: message }`         |

Field errors go under the input; everything else goes in an `Alert` above the
form. A failed list/board read gets an inline error state with **Try again**.
Mutations never fail silently.

---

## 6. How the code is written

### 6.1 Files and names

| Thing           | Convention                        | Example                            |
| --------------- | --------------------------------- | ---------------------------------- |
| Component files | kebab-case                        | `todo-form-dialog.tsx`             |
| Components      | PascalCase, named export          | `export function TodoFormDialog()` |
| Hooks           | `use-*.ts`, named `use*`          | `use-backlog.ts` → `useBacklog`    |
| Services        | resource name, object of methods  | `todos.ts` → `todosService`        |
| Query keys      | `query-keys.ts` → `*Keys`         | `todoKeys`, `sprintKeys`           |
| Zod schemas     | `*.schema.ts`, `*Schema`          | `todoFormSchema`                   |
| Stores          | `*.store.ts`, named `use*Store`   | `auth.store.ts`                    |
| Types           | `*.types.ts`, feature view models | `todo.types.ts`                    |
| Tests           | `*.test.ts(x)`, in `tests/`       | `backlog-flow.test.tsx`            |

Application code uses named exports; only `App.tsx` has a default export.
(Storybook stories keep their required `export default meta`.) This keeps
refactors and stack traces readable.

There are **no path aliases**. Imports are relative, so the file's location is
always obvious.

### 6.2 TypeScript

- Import types with `import type { ... }`.
- Prefer `interface` for props and object shapes; use `type` for unions,
  mapped types and inferred schema types.
- Use `as const` for constant maps, route tables and query keys.
- Do not use TypeScript `enum`; the server contract uses string unions.
- Use `satisfies`/explicit record types when a map must stay complete:

```ts
const VARIANT_STYLES: Record<ToastVariant, string> = { ... };
```

- Keep `src/types/api.ts` in sync with the server. It is copied from the
  server contract and is the source of truth for every request/response shape.
- Feature-only shapes (form values, filters, drag payloads) live in the
  feature's `types/`, not in `types/api.ts`.

### 6.3 Components

A component file usually contains:

1. imports, grouped (React, third-party, shared, feature-relative);
2. a props `interface`;
3. small local helpers or subcomponents;
4. one exported component.

```tsx
export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
}

export function Button({ variant = "primary", ...props }: ButtonProps) {
  // ...
}
```

Guidelines:

- Pages compose; components render. A page reads `useParams`, pulls data from
  hooks and wires dialogs. A card does not know about routing.
- Prefer composition (`children`, slots like `footer`, `actions`) over boolean
  prop explosions.
- Keep derived values in `useMemo` when they are non-trivial or used as effect
  dependencies.
- Keep event handlers named and local (`handleSubmit`, `openTodo`).
- Loading and empty states are explicit components (`*Skeleton`,
  `*EmptyState`, `*ErrorState`), not ad-hoc markup on every page.
- Dialogs are mounted conditionally (`{editingTodo ? <TodoFormDialog ... /> : null}`)
  so their internal state starts fresh each time.
- Drag-and-drop uses native HTML5 drag events, not a DnD library. The grip is
  the only drag affordance, and every drag action has a menu/keyboard
  equivalent.

### 6.4 Hooks and services

- One file per query or mutation in `hooks/`.
- Hooks call services. Components never call Axios directly.
- Services use only `request<T>(method, path, body)` from
  `services/client.ts`, so every request inherits the base URL, bearer token,
  timeout and `ApiError` normalisation.
- Do not put `useQuery` in a service and do not put URLs in a component.
- Feature hooks can call other features' hooks (for example the backlog reads
  sprint options), but keep the dependency direction acyclic.

### 6.5 Forms and validation

Forms are controlled and local:

```tsx
const [values, setValues] = useState(...);
const [errors, setErrors] = useState<Record<string, string>>({});
const [submitError, setSubmitError] = useState<string | null>(null);
```

The submit path is always:

1. `event.preventDefault()`;
2. `schema.safeParse(values)`;
3. on failure, `setErrors(zodFieldErrors(parsed.error))` and return;
4. on success, `await mutation.mutateAsync(parsed.data)`;
5. catch: `fieldErrors(error)` for server validation, `errorMessage(error)` for
   the alert;
6. close on success, keep the dialog open on failure.

Schemas mirror the server rules and normalise form strings before they are
sent:

```ts
export const todoFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title is required")
    .max(TODO_LIMITS.titleMax, "..."),
  labels: labelsField, // "a, b" → ["a", "b"]
  storyPoints: storyPointsField, // "" → null, "3" → 3
  dueDate: dueDateField, // "" → null, otherwise YYYY-MM-DD
  sprintId: z.string().transform((value) => (value === "" ? null : value)),
});
```

This means the request body contains real types (arrays, numbers, `null`), not
form strings. The UI form type stays in `types/` because it is deliberately
string-based.

Dialogs use the shared primitives:

- `Modal` for portalled dialogs with focus trap, Escape and scroll lock;
- `ConfirmDialog` for destructive confirmations;
- `Button type="submit" form="<id>"` in the footer so the submit button can
  live outside the `<form>`;
- `data-autofocus` on the field that should receive focus.

Do not stack modals. If a flow needs a second step (discard, delete, undo),
render an inline panel inside the same dialog.

### 6.6 Styling

All styling is Tailwind utilities over CSS-variable tokens.

- Use semantic utilities: `bg-background`, `text-foreground`,
  `text-muted-foreground`, `border-border`, `bg-card`, `ring-ring`.
- Do not hard-code brand colours in components. Tokens are defined in
  `src/index.css` and mapped to Tailwind in `@theme inline`.
- Project accents are token overrides: `projectToneClass(project.id)` adds
  `.project-tone-*`, which sets `--tone` / `--tone-soft`. Components read
  `bg-tone-soft`, `text-tone`.
- Type, priority and status tags have token families (`--type-*`,
  `--priority-*`, `--status-*`) with `-soft` backgrounds in both themes.
- Write **full class strings** so Tailwind can see them. Never build a class
  name dynamically (`bg-${color}-500` will not be generated). Use a record of
  complete strings instead.
- Compose conditional classes with an array and `.filter(Boolean).join(' ')`.
  There is no `cn`/`clsx` dependency.

```tsx
className={[
  'rounded-md border text-[13px] transition-colors',
  active ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card',
].join(' ')}
```

- The `.dark` class on `<html>` switches the token block. Components rarely
  need `dark:` variants; colour decisions belong in tokens.
- Use logical spacing/direction utilities (`ps-`, `pe-`, `ms-`, `me-`,
  `start-`, `end-`, `text-start`) so Arabic RTL mirrors correctly.
- Custom CSS in `index.css` is limited to tokens, project tones, the auth/dot
  decorations, shared keyframes and rich-text content; everything else is a
  utility.

### 6.7 Internationalisation and RTL

There is a small in-house i18n layer, not an i18n package.

- `src/i18n/locales/en.ts` is the source dictionary and the `TranslationKey`
  type.
- `src/i18n/locales/ar.ts` must stay key-for-key complete.
- Keys use `'domain.thing'`: `'common.save'`, `'projectForm.createTitle'`,
  `'timeline.emptyTitle'`.
- `useTranslation()` returns `{ t, locale, setLocale, toggleLocale, dir, isRtl }`.
- `translate(locale, key, vars)` exists for non-component code.
- Interpolation uses `{name}` placeholders: `t('timeline.sprintCount', { count })`.
- The locale is persisted (`kanbot-locale`) and applied to
  `<html lang dir>` before the first paint.

Adding a string means editing **both** dictionaries. The English values are
also asserted by tests, so changing an existing value can break a test for a
good reason.

Some older screens still contain English literals; new work should use `t()`
and logical direction utilities. When touching an older screen, translate the
strings you change rather than leaving a half-translated dialog.

### 6.8 Accessibility and motion

The codebase treats accessibility as part of the component contract:

- Every icon-only button has `aria-label` and, where useful, `title`.
- `Modal` is portalled, labelled with `aria-labelledby`, described with
  `aria-describedby`, traps Tab, closes on Escape, locks body scroll and
  restores focus to the trigger.
- Menus (`TodoCardMenu`, `SprintBoardCardMenu`, `AccountMenu`) implement
  `aria-haspopup` / `aria-expanded`, arrow/Escape handling, outside
  pointer-down dismissal and focus return.
- Drag-and-drop always has a keyboard/menu alternative. Dragging is a
  convenience, never the only way to perform an action.
- Loading regions use `role="status"` and `aria-live`; errors use `role="alert"`.
- Form fields wire `aria-invalid` and `aria-describedby` to their error/helper
  text through the shared field primitives.
- `MotionConfig reducedMotion="user"` plus `useReducedMotion()` disables or
  shortens animation when the OS asks for it.
- In test mode (`import.meta.env.MODE === 'test'`) enter/exit animations are
  skipped so assertions are not timing-dependent.

When adding a custom widget, mirror the patterns in `components/ui/modal.tsx`
and `features/backlog/components/todo-card-menu.tsx`.

### 6.9 Security-sensitive rendering

- Never use `dangerouslySetInnerHTML` for model or user output.
- Assistant replies render through `features/ai/components/markdown.tsx`,
  which builds React elements and only allows safe link schemes.
- Todo descriptions are stored as Markdown. `src/lib/rich-text.ts` is the only
  bridge between Markdown, HTML and plain text:
  - `markdownToHtml` runs `marked` then `DOMPurify`;
  - `htmlToMarkdown` converts the contentEditable DOM with Turndown;
  - `markdownToPlainText` produces the single-line card/search preview.
- Editing a todo never changes the wire format: Markdown is what the API
  already stores.

### 6.10 Permissions in the UI

Permissions are computed, not scattered:

- `projectAccess(project)` returns `'owner' | 'member'` and defaults legacy
  responses to owner.
- `canManageProject(project)` gates create/edit/delete controls.
- `isSharedProject(project)` enables presence.
- `ProjectStatusesProvider` / `useProjectStatuses()` shares the project's
  normalized status list with nested screens.

Hiding a control is a UX decision, **not** security. The API is the source of
truth: out-of-scope resources return 404 and insufficient roles return 403.
Never let a member-only path rely on a hidden button.

### 6.11 Icons, images and PWA

- Import icons from `src/assets/icons`:

  ```tsx
  import { PlusIcon, TrashIcon } from "../../../assets/icons";
  <PlusIcon width={14} height={14} />;
  ```

  The barrel wraps Lucide so every icon defaults to an 18px, 1.8-stroke,
  decorative (`aria-hidden`) glyph. The older per-icon SVG files remain in
  `assets/icons/` for historical reference; new code uses the barrel.

- Static images live in `src/assets/images` and are re-exported by
  `src/assets/images/index.ts`. Server-hosted background images go through
  `assetUrl()`.
- PWA concerns are centralised:
  - `features/pwa/lib/install-store.ts` holds the one captured install prompt;
  - `useInstallPrompt` reads it via `useSyncExternalStore`;
  - `PwaStatus` handles offline, update-ready and update-reload UI;
  - `main.tsx` initialises the install listener;
  - `vite.config.ts` defines the manifest and Workbox caching.
- The dev server disables the service worker. Use `npm run build && npm run
preview` to test install, offline and update behaviour.

---

## 7. Routes

Routes are declared once in `src/App.tsx` and use constants from the owning
feature, so links never drift.

| Path                                     | Page                  | Guard            |
| ---------------------------------------- | --------------------- | ---------------- |
| `/`                                      | `LandingPage`         | public           |
| `/login`                                 | `LoginPage`           | `GuestRoute`     |
| `/register`                              | `SignupPage`          | `GuestRoute`     |
| `/projects`                              | `ProjectsPage`        | `ProtectedRoute` |
| `/projects/:projectId`                   | redirect to backlog   | `ProtectedRoute` |
| `/projects/:projectId/backlog`           | `ProjectBacklogPage`  | `ProtectedRoute` |
| `/projects/:projectId/board`             | `ProjectBoardPage`    | `ProtectedRoute` |
| `/projects/:projectId/timeline`          | `ProjectTimelinePage` | `ProtectedRoute` |
| `/projects/:projectId/statuses`          | `ProjectStatusesPage` | `ProtectedRoute` |
| `/projects/:projectId/sprints`           | `ProjectSprintsPage`  | `ProtectedRoute` |
| `/projects/:projectId/sprints/:sprintId` | `SprintDetailPage`    | `ProtectedRoute` |
| `*`                                      | `NotFoundPage`        | public           |

The **current project always comes from the URL**, never from a store. That is
why project switching is navigation, and why the shell's switcher uses
`PROJECT_ROUTES.*`.

`GuestRoute` redirects an authenticated user away from login/register (honouring
a safe `redirect` query param). `ProtectedRoute` remembers the current location
and redirects to `/login?redirect=...` when there is no session.

---

## 8. Testing

### 8.1 Setup

`vitest.config.ts` defines two projects:

1. **jsdom** with `src/test/setup.ts` — the application suite.
2. **Storybook** in headless Chromium — runs stories as browser tests.

`src/test/setup.ts`:

- loads `@testing-library/jest-dom/vitest`;
- raises `asyncUtilTimeout` to 8s for full-page flows;
- configures the real token getter, mirroring `main.tsx`.

`src/test/api-mock.ts` replaces the Axios adapter, so tests use the **real**
interceptors, services, cache and UI without a network:

```ts
const calls = mockApi((config) => {
  if (config.url === "/projects")
    return { status: 200, data: { projects: [] } };
  return {
    status: 401,
    data: { error: { code: "UNAUTHORIZED", message: "..." } },
  };
});
```

It records requests (`url`, `method`, headers) for assertions and supports a
simulated network failure through `networkError()`.

### 8.2 What each kind of test covers

| Kind            | Example                                        | Focus                                                                                                    |
| --------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Flow test       | `features/backlog/tests/backlog-flow.test.tsx` | Render the real `App`, drive it with `userEvent`, assert what the user sees and the exact request bodies |
| Schema test     | `features/backlog/tests/todo.schema.test.ts`   | Zod normalisation, limits, `'' → null`, enums                                                            |
| Pure logic test | `features/timeline/tests/timeline.lib.test.ts` | Date ranges, positions, grouping                                                                         |
| Component test  | `components/ui/rich-text-editor.test.tsx`      | Editor keyboard and Markdown conversion                                                                  |
| Story test      | `src/stories/*.stories.ts`                     | Isolated component rendering/a11y via Storybook                                                          |

Flow tests render the app like a user would:

```tsx
render(
  <QueryClientProvider client={queryClient}>
    <MemoryRouter initialEntries={["/projects/p-1/backlog"]}>
      <App />
    </MemoryRouter>
  </QueryClientProvider>,
);
```

They reset `localStorage` and Zustand stores in `beforeEach`, and assert on
roles/labels rather than implementation details. If a test needs a request
body, assert on the recorded adapter call instead of mocking the service.

### 8.3 Guidance

- Test behaviour: what is visible, what request was sent, what happened after
  failure. Avoid testing hook internals.
- Every bug fix should add or adjust a test at the level where the bug lived
  (schema, pure helper or flow).
- Prefer the existing fixtures (`makeTodo`, `makeSprint`, `seedBackend`) over
  new ad-hoc objects.
- Keep tests deterministic: no real timers, no network, no reliance on
  animation completion.
- When adding a new requirement, add it to the feature's `README.md` and to
  the flow test that proves it.

---

## 9. Recipes

### Add a read-only project page

1. Create `features/<feature>/pages/<name>-page.tsx`.
2. Read `projectId` with `useParams`.
3. Load the project with `useProject(projectId)` and handle
   `ProjectWorkspaceSkeleton` / `ProjectErrorState`.
4. Render inside `<ProjectShell project={project} surfaceId="...">` and reuse
   `ProjectWorkspaceHeader`.
5. Add a route pattern to `PROJECT_ROUTE_PATTERNS` and a route helper to
   `PROJECT_ROUTES`.
6. Register the route in `App.tsx` inside `ProtectedRoute`.
7. Add the page to the feature's `index.ts`.
8. Add a flow test and a short README section.

### Add a query

1. Add the method to the matching file in `services/` using `request<T>`.
2. Make sure the response type exists in `types/api.ts`.
3. Add a key to the feature's `query-keys.ts`.
4. Create `hooks/use-<thing>.ts` with `useQuery`.
5. Consume it from the page/component; handle pending, error and empty states.

### Add a mutation

1. Add the service method.
2. Create `hooks/use-<action>.ts` with `useMutation`.
3. Decide whether it needs optimistic UI. If yes, store the previous cache in
   `onMutate`, restore it in `onError`, and re-sync from the response in
   `onSuccess`.
4. Invalidate the screens whose counters changed (project detail/list, sprint
   list/stats, todo list).
5. Show field errors with `fieldErrors` / `todoServerErrors` and everything
   else with `errorMessage`.
6. Add a flow test that asserts the request body and the UI result.

### Add a form dialog

1. Add a Zod schema in `schema/`.
2. Build a controlled form with the shared `TextField`, `TextareaField`,
   `SelectField` or `RichTextEditor`.
3. Use `Modal` with a stable `form="<id>"` and footer buttons.
4. Validate with `safeParse`; map issues with `zodFieldErrors`.
5. Submit through a mutation hook; map server issues with `fieldErrors`.
6. Close only on success; disable closing while pending.
7. For destructive actions, use `ConfirmDialog` or an inline confirmation
   panel, never a second stacked modal.

### Add a translated string

1. Add the key to `src/i18n/locales/en.ts`.
2. Add the same key to `src/i18n/locales/ar.ts`.
3. Use `const { t } = useTranslation()` in components.
4. Use `translate(locale, key, vars)` in non-React code.
5. Use `{count}`/`{date}` placeholders and the singular/plural pair pattern
   already used by `timeline.*` and `dates.*`.

### Add a status colour

1. Extend `StatusColor` and `STATUS_COLORS` in the server contract and
   `types/api.ts`.
2. Add the full light/dark class strings to `STATUS_DOT_CLASS`,
   `STATUS_SOFT_CLASS` and `STATUS_SWATCH_CLASS` in
   `features/projects/lib/status-meta.ts`.
3. Add labels to both dictionaries.
4. Never interpolate `bg-${color}-500`; Tailwind must see complete strings.

### Add a whole feature

1. Create the folder with only the subfolders you need.
2. Add `types/`, `query-keys.ts` and `index.ts` first.
3. Build from the data down: service → hook → component → page.
4. Add constants and schemas close to their use.
5. Add tests next to the feature.
6. Write `README.md` with requirements, routes, data flow, decisions and
   tests.
7. Register routes and import only through the public surface.

---

## 10. Rules of thumb

- **Server state is not client state.** Query for it; do not mirror it in
  Zustand.
- **One source of truth per concern.** Route params own the current project;
  `query-keys.ts` owns cache identity; `types/api.ts` owns the wire contract.
- **Pages fetch, components render.** If a component needs data, it receives
  it or calls a hook; it never reaches for Axios.
- **Small modules with one job.** A hook file does one query or mutation; a
  `lib` file is pure.
- **Optimism is a contract.** If you update the cache before the server
  answers, you must be able to restore the exact previous state.
- **Invalidate what displays the number**, not the whole cache.
- **The server is the authorization boundary.** Hiding UI is not protection.
- **Tokens, not colours.** Use design tokens and full Tailwind class strings.
- **English and Arabic move together.** Add keys to both dictionaries.
- **Keyboard-parity first.** Every drag, hover and menu action needs a
  keyboard path.
- **Do not trust HTML from models or users.** Render React nodes or sanitise.
- **Reuse the primitives.** If a dialog, field, menu or empty state already
  exists, extend it rather than forking it.
- **Keep the contract in sync.** If the API changes, update
  `src/types/api.ts`, the service and the feature README together.

---

## 11. Where to read next

| Topic                                   | Document                                                                                              |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Product requirements and feature matrix | [`README.md`](README.md)                                                                              |
| Landing page                            | [`src/features/landing/README.md`](src/features/landing/README.md)                                    |
| Auth, guards, session bootstrap         | [`src/features/auth/README.md`](src/features/auth/README.md)                                          |
| Projects, sharing, statuses             | [`src/features/projects/README.md`](src/features/projects/README.md)                                  |
| Backlog, todos, rich text               | [`src/features/backlog/README.md`](src/features/backlog/README.md)                                    |
| Sprints, board, reports                 | [`src/features/sprints/README.md`](src/features/sprints/README.md)                                    |
| Timeline maths and rendering            | [`src/features/timeline/README.md`](src/features/timeline/README.md)                                  |
| AI assistant and dialogs                | [`src/features/ai/README.md`](src/features/ai/README.md)                                              |
| Presence and live cursors               | [`src/features/presence/README.md`](src/features/presence/README.md)                                  |
| Install, offline and updates            | [`src/features/pwa/README.md`](src/features/pwa/README.md)                                            |
| Server contract                         | [`../server/src/types/api.ts`](../server/src/types/api.ts) and [`src/types/api.ts`](src/types/api.ts) |
