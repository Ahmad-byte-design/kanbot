# PWA feature

Installability, the service worker update prompt and connectivity feedback.

The build configuration lives in [`../../../vite.config.ts`](../../../vite.config.ts).
This feature owns the runtime pieces:

| File | Purpose |
|---|---|
| `lib/install-store.ts` | Module-level install state shared by every install button. Captures `beforeinstallprompt` once, handles `appinstalled`, detects standalone and iOS. |
| `lib/register-sw.ts` | Thin re-export of `useRegisterSW` from `virtual:pwa-register/react`, so tests can mock one local module instead of Vite's virtual module. |
| `hooks/use-install-prompt.ts` | `useSyncExternalStore` adapter plus a one-shot `install()` action. |
| `hooks/use-online-status.ts` | `useSyncExternalStore` over the browser `online`/`offline` events. |
| `components/install-app-button.tsx` | Compact icon or regular outline button. Uses the native prompt where available and opens numbered iOS “Add to Home Screen” steps otherwise. |
| `components/pwa-status.tsx` | Global offline banner, update-available card and one-time offline-ready note. |

## Public API

```ts
import { InstallAppButton, PwaStatus, useInstallPrompt, useOnlineStatus } from '@/features/pwa';
```

`PwaStatus` is mounted once in `main.tsx`, outside the route table, so it also
appears while the session bootstrap is loading or failing. `InstallAppButton`
is rendered in the workspace sidebar and on the projects page; it renders
nothing when the app is already installed or the browser cannot install it.

## Update flow

`registerType` is `'prompt'` and Workbox does **not** skip waiting. When a new
service worker is installed and waiting:

1. `useRegisterSW` reports `needRefresh`.
2. `PwaStatus` shows **Reload** / **Later**.
3. **Reload** calls `updateServiceWorker(true)`, which posts `SKIP_WAITING` to
   the waiting worker; the resulting `controlling` event reloads the page.

Nothing reloads without the user asking, so in-progress edits are never lost.

## Offline model

The generated service worker precaches the app shell and a handful of static
assets. API requests are excluded from the navigation fallback, so data still
requires the server. The banner says exactly that instead of implying that
mutations queue up. Development mode disables the service worker so HMR never
receives a stale cache; install and update behaviour must be checked with
`npm run build && npm run preview`.

## Tests

`tests/pwa.test.tsx` mocks `lib/register-sw` and covers the offline banner,
the update prompt, the offline-ready note and the native install prompt. The
install store is shared module state, so the install case runs after the status
cases and uses the real `beforeinstallprompt` listener.
