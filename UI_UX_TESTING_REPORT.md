# Kanbot — UI/UX, Functional & Accessibility Audit

**Report date:** 13 November 2026
**Application:** Kanbot — sprint board with an AI teammate
**Audit environment:** isolated copy of the app and database (`localhost:5174` web / `localhost:4100` API)
**Method:** live browser testing with Playwright (Chromium 1.65) and axe-core 4.14, DOM/computed-style/bounding-box measurement, keyboard traces, and screenshots
**Source code changed during audit:** none

---

## 1. Executive Summary

Kanbot's core product works. Sign-in, project CRUD, backlog CRUD, filters, quick-create, drag-and-drop, board status moves, sprint lifecycle dialogs, status management, the mock AI assistant, and the empty/error states all functioned without crashes or console errors. The design system is visually consistent, forms are labelled, dialogs trap focus, focus rings are clearly visible, and most responsive layouts avoid page-level horizontal overflow.

The app is **not yet WCAG 2.2 AA compliant**, and two functional defects have outsized impact:

1. **The backlog row action menu opens downward and off-screen for lower rows.** At 1366×768 the menu spans y=667–1083 (315 px below the viewport), with 12 of 14 items initially invisible while the page is already at maximum scroll.
2. **Arabic is only partially implemented.** The app shell switches to `dir="rtl"` and Arabic navigation, but the login/register forms and the main content of Backlog, Board, Sprints and Sprint detail remain in English (0 Arabic UI strings measured on those four pages).

Additional high-impact issues are the mobile navigation drawer's keyboard behaviour, systemic color-contrast failures in the accent/status tokens, and the AI "Summarize sprint" flow saving a report even though the UI says to review before saving and offers only Cancel/Regenerate.

### Severity summary

| Severity | Count |
| --- | --- |
| **CRITICAL** | **0** |
| **HIGH** | **5** |
| **MEDIUM** | **14** |
| **LOW** | **9** |
| **SUGGESTION** | **5** |
| **Total findings** | **33** |

### Top five actions

1. Portal the backlog row menu and flip/clamp it to the viewport (UIX-001).
2. Complete the Arabic catalogs for auth and workspace content, or gate the locale switch (UIX-002).
3. Make the mobile drawer inert when closed and a real, focus-managed dialog when open (UIX-003).
4. Rebuild the accent/status color tokens to meet 4.5:1 in both themes (UIX-004).
5. Make AI summary saving explicit (Save / Discard / Remove) and align the copy (UIX-005).

---

## 2. Coverage

### 2.1 Test environment

| Item | Value |
| --- | --- |
| Frontend under test | `http://localhost:5174` (isolated Vite server) |
| API under test | `http://localhost:4100/api` (isolated server + copied DB) |
| Database | `/tmp/kanbot-audit/db.json` (copy; production data untouched) |
| Account | `demo@kanbot.dev` / `password123` |
| AI mode | Mock (empty `AI_API_KEY`) |
| Browsers | Chromium via Playwright 1.65 |
| Accessibility engine | axe-core 4.14 (WCAG 2.0/2.1/2.2 A+AA + best-practice rules) |
| Themes | Light and dark (`html.dark`, `kanbot-theme=dark`) |
| Locales | English and Arabic (`dir=rtl`, `lang=ar`) |
| Viewports | 320×667, 375×812, 430×932, 768×1024, 1366×768, 1440×900, 1920×1080 |

### 2.2 Pages and routes covered

| Page | Route | Coverage |
| --- | --- | --- |
| Landing | `/` | Sections, nav, CTAs, skip link, theme/language toggles, light/dark, 320–1920 |
| Login | `/login` | Empty/invalid submit, show password, demo fill, success, AR, axe, 320/1440 |
| Register | `/register` | Empty/mismatch validation, labels/autocomplete, axe, AR, 320/1440 |
| Projects | `/projects` | Cards, create/edit/delete, validation, duplicate key, add member, empty/error, AR, dark |
| Backlog | `/:project/backlog` | Quick add, search/filters/clear, row menu, status change, delete, drag, planned shelf, AR, dark |
| Todo detail | modal | Edit, validation, description counter, labels, subtasks, delete, responsive |
| Board | `/:project/board` | Columns, card menu, drag between columns, complete/summarize, keyboard, dark |
| Sprints | `/:project/sprints` | Cards, create dialog, validation, planned/active/completed, AR |
| Sprint detail | `/:project/sprints/:id` | Metrics, todo list, AI summary, planned-sprint actions, 320–1920 |
| Timeline | `/:project/timeline` | Bars, links, mobile scroll, contrast, light/dark |
| Statuses | `/:project/statuses` | Reorder, add/edit/delete, in-use guard, heading structure, AR |
| 404 / invalid project | unknown route / bad id | Copy and HTTP status |
| AI assistant | drawer + 3 flows | Chat, create todos, plan sprint, summarize |

### 2.3 Interactions exercised

- Auth: sign in, sign out, redirect return path, show/hide password, language switch, theme switch, demo credentials.
- Projects: create with blank/duplicate/valid key; edit; delete; add member validation; member dialog keyboard.
- Backlog: quick create, search, priority/type filters, clear filters, empty filter state, status change, delete flow and toast, row-menu keyboard, drag reorder/status, plan shelf.
- Todo detail: title/description limit, label limits, subtask add/remove, delete confirmation, Escape/focus restoration, responsive modal.
- Board: six columns, horizontal scroll, drag between columns (persisted), card menu, summarize dialog, complete-sprint dialog (cancelled).
- Sprints: create/validation, planned/active/completed cards, detail metrics, AI summary regenerate.
- Statuses: move up/down (persisted and restored), edit dialog, add temp status, delete guard.
- AI: chat reply, create-todos drafts (11 drafts/29 pts), plan-sprint drafts (17/20 pts), summarize (saved).
- Global: account menu, mobile drawer, 404, invalid project, dark mode, Arabic.

### 2.4 NOT TESTED

| Area | Reason |
| --- | --- |
| Real AI provider behaviour | AI forced to deterministic mock mode (`AI_API_KEY=`). |
| Visual pixel review of screenshots | The audit agent cannot view images; findings rely on DOM, computed styles, geometry, and axe. Screenshots are provided for human review. |
| Screen readers (NVDA/JAWS/VoiceOver) | No AT available; structural findings only. |
| Firefox/Safari/Edge | Chromium-only run. |
| Touch drag-and-drop | Desktop pointer drag only; no touch emulation. |
| Email delivery / member invitation acceptance | Add-member validation tested; no outbound email integration. |
| Registration completion | Validation only; no real account created. |
| PWA install / offline mode | Not exercised. |
| Zoom 200%/400% reflow | Viewport widths tested, but not browser zoom or OS text scaling. |
| Slow network / API failure states | Only the duplicate-key 409 and invalid-project state observed. |
| Payments | No payment functionality found. |
| Print styles, native date-picker UX | Out of scope. |

---

## 3. Detailed Bug Reports

Range conventions: `UIX-0xx` = defect, `S-0x` = suggestion. Evidence paths are relative to the workspace root.

### HIGH

---

#### UIX-001 — Backlog row action menu opens downward and off-screen

| Field | Detail |
| --- | --- |
| **Severity** | HIGH |
| **Category** | Functional / Layout |
| **Page** | Backlog (`/:project/backlog`) |
| **Component** | `src/features/backlog/components/todo-card-menu.tsx`, `.rise-in` in `src/index.css` |

**Description.** The menu is positioned with an inline `transform: translateY(-100%)` so it should open upward, but the `rise-in` animation ends with `transform: none` and overrides the inline transform. The menu therefore always opens downward, without viewport collision handling. For rows near the bottom of the page, most of the menu is clipped.

**Reproduction steps**
1. Sign in, open the "Kanbot Web App" backlog at 1366×768.
2. Scroll to the final backlog row and click its `Actions for …` button.
3. Inspect the menu position and try to click "Delete todo" or a status option.

**Expected.** The menu flips upward (or clamps) when there is not enough space below; every item is visible and clickable.

**Actual.** Menu top y=667, bottom y=1083 in a 768 px viewport (315 px below the fold). 12 of 14 items are initially off-screen, including all status options, Move to top/bottom, sprint moves and Delete. The page is already at maximum scroll (`scrollY=999`, 0 px scroll remaining), so only the ~101 px visible strip of the menu (2 items) can be used. Playwright clicks on lower items timed out because they are outside the viewport. Inline style contains `transform: translateY(-100%)` while computed transform is `matrix(1, 0, 0, 1, 0, 0)` and computed `animation-name: rise-in`.

**Evidence.** `frontend/qa-screenshots/12-row-actions-menu-1366.png`, `15-row-menu-overflow-1366.png`, `82-backlog-row-menu-overflow-1366.png`; measured menu/item geometry; `src/index.css` reductions/animations around lines 427/469.

**Recommended solution.** Render the menu in a portal with `position: fixed` and viewport-aware placement (preferred side + flip + clamp), or compute `top` so the menu fits. Remove `transform` from the entry animation (animate opacity/scale via a child element). Add a regression test that opens the last row's menu at 1366×768 and asserts every menu item is within the viewport.

---

#### UIX-002 — Arabic locale only translates the shell; core screens remain English

| Field | Detail |
| --- | --- |
| **Severity** | HIGH |
| **Category** | Internationalization / Consistency |
| **Pages** | Login, Register, Projects, Backlog, Board, Sprints, Sprint detail (Statuses/Timeline partially) |
| **Component** | i18n catalogs and locale-aware copy across `src/features/auth`, `src/features/backlog`, `src/features/sprints`, `src/features/projects` |

**Description.** Switching to العربية sets `dir="rtl"` and `lang="ar"` and translates the marketing panel and sidebar navigation, but the login/register forms and most workspace UI strings stay English. The result is a mixed RTL shell containing LTR English content, which is confusing and fails language expectations.

**Reproduction steps**
1. Open `/login` and click "Change language".
2. Observe the marketing panel in Arabic while "SIGN IN", "Welcome back", "Email", "Password", "Sign in", "Fill demo credentials" remain English.
3. Sign in, open Backlog / Board / Sprints / Sprint detail and inspect visible UI strings.

**Expected.** All product UI strings are translated for the selected locale, or the locale switch is unavailable for untranslated surfaces.

**Actual.** Measured visible UI strings with `lang=ar` / `dir=rtl`:
- Login and Register: the marketing panel is Arabic but the entire form card remains English — "SIGN IN", "Welcome back", "Email", "Password", "Sign in", "Full name", "Confirm password", "Create account", "Use 8 characters or more.", "Passwords do not match".
- Backlog: 0 Arabic UI strings in `<main>`; all section titles, sprint cards, start/edit/delete labels, filters and metadata are English ("Planned sprints", "Start sprint", "Create sprint", priority/type labels).
- Board: 0 Arabic UI strings in `<main>` ("Sprint details", "Complete sprint", "Done", "In flight", "Drop a todo here").
- Sprints: 0 Arabic UI strings in `<main>` ("Sprints", "All sprints", "On the board", "Planned", "Completed").
- Sprint detail: 0 Arabic UI strings in `<main>` ("Completed todos", "Points done", "Carried over", "Completion", "Open board", "Complete sprint").
- Projects: only the "New project" action is Arabic; card metadata remains English ("Private project", "No description yet", "Empty board", "Shared · 2 members").
- Statuses: action labels are Arabic, but the raw route eyebrow, status names and keys (`todo`, `in_progress`, `In review`) are English.
- Timeline: mostly Arabic labels, but sprint names and the "Planned" badge remain English.

**Evidence.** `frontend/qa-screenshots/47-login-ar-1440.png`, `83-login-ar-recheck.png`, `59-backlog-ar-1440.png`, `80-register-ar-320.png`, `73-statuses-320.png`; measured string counts and `documentElement.lang/dir`.

**Recommended solution.** Complete the Arabic catalog for auth and workspace features (including empty states, dialogs, toasts, validation, dates/numbers), add a missing-key lint/CI check, and do not expose a locale until it reaches an agreed coverage threshold. Ensure English strings embedded in an Arabic page are marked `lang="en"` if they remain data.

---

#### UIX-003 — Mobile navigation drawer is tabbable when closed and unmanaged when open

| Field | Detail |
| --- | --- |
| **Severity** | HIGH |
| **Category** | Accessibility / Keyboard / Mobile |
| **Pages** | All workspace pages below the desktop breakpoint (tested at 375×812 and 768×1024) |
| **Component** | App sidebar / off-canvas drawer, mobile header "Open menu" |

**Description.** The closed off-canvas sidebar remains in the tab order off-screen. Opening it does not move focus into the drawer, does not trap focus, does not mark it as a dialog, and does not lock background scrolling. Escape closes it but can leave focus on a now-hidden control. The trigger has no `aria-expanded` or `aria-controls`.

**Reproduction steps**
1. At 375×812, open any workspace page with the drawer closed.
2. Press Tab from the top of the page and record focus positions.
3. Click "Open menu"; press Tab several times; scroll the page; press Escape.

**Expected.** Closed drawer is inert/`aria-hidden` and skipped by Tab; trigger exposes expanded state and controls; focus enters the drawer, is trapped, and returns to the trigger on close; background is inert and scroll-locked.

**Actual.**
- Closed: Tab reaches `All projects` (x=−244), `Close menu` (x=−40), the project button (x=−248), `Backlog` (x=−248) — all off-screen.
- Trigger: `aria-expanded` and `aria-controls` are both `null`.
- Open: focus stays on "Open menu"; no `role="dialog"`; body/html overflow remains `visible`; programmatic scroll changed `scrollY` from 0 to 900 while the drawer was open; focus is not trapped (Tab walks the page and then the drawer).
- Escape closes but focus remains on the off-screen `All projects` (x=−244).
- At 768 the drawer is still off-canvas (x=−256, `position: fixed`), so this affects tablet widths too.

**Evidence.** `frontend/qa-screenshots/41-backlog-375.png`, `42-backlog-menu-375.png`, `77-backlog-768.png`; measured tab sequences and drawer geometry.

**Recommended solution.** When closed, apply `inert` (and `aria-hidden`) or unmount the drawer; add `aria-expanded`/`aria-controls` to the trigger. When open, use `role="dialog" aria-modal="true"`, move focus to the close button or first nav item, trap focus, lock body scroll, make the rest of the page inert, and restore focus to the trigger on close.

---

#### UIX-004 — Systemic color-contrast failures in accent and status tokens

| Field | Detail |
| --- | --- |
| **Severity** | HIGH |
| **Category** | Accessibility (WCAG 1.4.3 Contrast) |
| **Pages** | Backlog, Board, Sprints, Timeline, Statuses, Sprint detail (light and dark) |
| **Component** | Teal accent tokens (`text-tone`, `bg-tone-soft`), success/status badges, timeline bar labels |

**Description.** The accent teal and success green are used as small text on very light tinted backgrounds, producing ratios below 4.5:1. The same teal is used as a solid background behind tiny white labels (3.74:1 at 9 px). Dark mode has additional failures on the timeline due to light mint backgrounds with light text.

**Reproduction steps**
1. Sign in and visit Backlog, Board, Sprints, Timeline, Statuses and Sprint detail in light mode.
2. Run axe with WCAG 2.2 AA tags; inspect the color-contrast failures.
3. Toggle dark mode and repeat on Timeline.

**Expected.** ≥4.5:1 for normal text and ≥3:1 for large text (≥24 px or 18.66 px bold) in both themes.

**Actual.** axe reported:
- Backlog: 18 nodes across 6 distinct token pairs — type badge 3.59:1 (#0d9488 on #f0fdfa), success 3.27:1 (#059669 on #e4f2ef), priority medium 3.56:1 (#0284c7 on #e0f2fe), task 3.56:1, priority low 4.34:1 (#64748b on #f1f5f9), bug 3.91:1 (#e11d48 on #ffe4e6), all at 10 px.
- Board: 9 nodes — 3.59:1 type badge, 3.74:1 teal eyebrow `#0d9488` on `#ffffff` at 10 px, 3.56/3.91/4.34 badges, and one 16 px `<dd>` at 3.61:1.
- Sprints: 3 nodes — 3.59:1, done badge 3.57:1.
- Timeline: 4 nodes — 3.59:1, success 3.27:1, 9 px white bar label 3.74:1, done badge 3.57:1.
- Statuses: 2 nodes — 3.59:1, 3.33:1.
- Sprint detail: 9 nodes — including a 20 px 3.74:1 metric and 3.59/3.57 badges.
- Dark Timeline: white label on `#5eead4` 1.47:1, sprint name `#f8fafc` on `#449f98` 3.01:1, "22%" 4.06:1.
- Dark mode was clean for contrast on Projects/Backlog/Board/Sprints/Statuses; Sprint detail retained structural issues (see UIX-018).

**Evidence.** `frontend/qa-screenshots/53-backlog-dark-1440.png`, `54-timeline-dark-1440.png`, `51-dark-sprint-detail-1440.png`, `25-timeline-1440.png`, `07-backlog-1440.png`; axe node ratios above.

**Recommended solution.** Stop using the 500-level accent as text on 50-level tints. Introduce accessible "on-soft" text tokens (e.g., teal-700/800, green-700) and dark-mode-specific pairs; use dark text on mint/teal fills; increase 9–10 px labels to ≥12 px. Re-run axe in both themes across all routes as a CI gate.

---

#### UIX-005 — "Summarize sprint" saves immediately; Cancel does not discard

| Field | Detail |
| --- | --- |
| **Severity** | HIGH |
| **Category** | Functional / Data integrity / Copy |
| **Pages** | Board "Summarize" dialog, AI drawer "Summarize sprint", Sprint detail |
| **Component** | `src/features/ai` summarize dialog and sprint summary persistence |

**Description.** Opening Summarize generates a report and persists it ("Generated … · Saved on this sprint"). The footer simultaneously says "AI can make mistakes. Review before saving.", but there is no Save button — only Cancel and Regenerate. Cancel does not remove the saved summary, so the review copy does not match the behaviour.

**Reproduction steps**
1. On the board, click "Summarize" (or AI → Summarize sprint) for Sprint 2.
2. Note the "Saved on this sprint" status and absence of a Save action.
3. Click Cancel; open Sprint 2 detail.

**Expected.** Nothing is saved until an explicit Save, or the UI clearly states auto-save and offers Remove/Undo.

**Actual.** Summary is saved on generation/regeneration. Cancel closes the dialog but the summary remains on Sprint 2 detail (verified after navigation). Regenerate overwrites without confirmation.

**Evidence.** `frontend/qa-screenshots/21-summarize-dialog-1440.png`, `40-sprint-detail-summary-saved-1440.png`; dialog text "Saved on this sprint" and persisted summary in the isolated DB.

**Recommended solution.** Add explicit **Save** and **Discard** actions, persist only on Save, and change the footer copy accordingly. Alternatively keep auto-save but label it clearly and provide **Remove summary** (and an undo toast). Track dirty state so Cancel can restore the previous summary.

---

### MEDIUM

---

#### UIX-006 — Form validation errors are not announced and focus is not moved

| Field | Detail |
| --- | --- |
| **Severity** | MEDIUM |
| **Category** | Accessibility (WCAG 3.3.1 / 3.3.3) |
| **Pages** | Login, Register, New project, Todo detail, Create sprint |
| **Component** | Shared form error rendering |

**Description.** Invalid submissions render error text and set `aria-invalid`/`aria-describedby` on inputs, but the error nodes have no `role="alert"` or `aria-live`, and focus stays on the submit button. Keyboard and screen-reader users get no announcement and must search for the error.

**Reproduction steps**
1. On `/login`, press Tab to "Sign in", activate it with an empty form.
2. Inspect the active element and the error nodes.
3. Repeat in the New project dialog with an empty name.

**Expected.** An error summary/live region announces the failure, and focus moves to the first invalid field.

**Actual.** Active element remains `BUTTON|Sign in` (and `BUTTON` in the dialog); both errors are plain elements with `aria-live=null`, `role=null`. Inputs do have `aria-invalid="true"` and `aria-describedby="…-error"`.

**Evidence.** `frontend/qa-screenshots/46-login-320-errors.png`, `49-new-project-validation-1440.png`, `63-todo-title-validation.png`.

**Recommended solution.** On failed submit, focus the first invalid control and announce a summary through a polite/assertive live region (or add `role="alert"` to the error text). Keep the existing `aria-describedby` associations.

---

#### UIX-007 — Every route uses the same document title

| Field | Detail |
| --- | --- |
| **Severity** | MEDIUM |
| **Category** | Accessibility (WCAG 2.4.2) / SEO |
| **Pages** | All routes |
| **Component** | SPA document title management |

**Description.** Route changes do not update `<title>`. Login, projects, backlog, board, sprints, sprint detail, timeline and statuses all report "Kanbot — sprint board with an AI teammate".

**Reproduction steps**

1. Navigate between `/login`, `/projects`, `/:project/board`, `/:project/timeline`.
2. Read `document.title` after each navigation.

**Expected.** Each route has a unique, descriptive title (ideally including project and sprint names).

**Actual.** All measured routes return the same title; the 404 route also reuses it.

**Evidence.** Measured titles and `frontend/qa-screenshots/74-404-route.png`.

**Recommended solution.** Add a small `useDocumentTitle` hook/Helmet per route, e.g. "Backlog · Kanbot Web App — Kanbot", "Sprint 2 · Sprints — Kanbot", "Sign in — Kanbot", "Page not found — Kanbot".

---

#### UIX-008 — Statuses page shows a raw route path and two H1s

| Field | Detail |
| --- | --- |
| **Severity** | MEDIUM |
| **Category** | Semantics / Content |
| **Page** | Statuses |
| **Component** | `src/features/projects/pages/project-statuses-page.tsx` (eyebrow, lines ~224–226) |

**Description.** The page eyebrow prints the literal path `/projects/<uuid>/statuses` in uppercase letter-spaced text, and the page has two `<h1>` elements ("Kanbot Web App" and "Statuses"). At 320 px the path wraps to two lines (33 px tall).

**Reproduction steps**

1. Open `/:project/statuses` at 1440 and 320.
2. Inspect the eyebrow text and the heading outline.

**Expected.** A human breadcrumb ("Kanbot Web App / Statuses") and exactly one H1 ("Statuses"), with the project name as a link or plain text.

**Actual.** Raw route path; `h1Count = 2`.

**Evidence.** `frontend/qa-screenshots/26-statuses-1440.png`, `73-statuses-320.png`; measured text and heading counts.

**Recommended solution.** Replace the path with a localized breadcrumb; render the project name as a non-heading crumb and keep a single H1. Add a heading-outline assertion to tests.

---

#### UIX-009 — Blank-key hint contradicts the generated project key

| Field | Detail |
| --- | --- |
| **Severity** | MEDIUM |
| **Category** | Copy / Behaviour mismatch |
| **Page** | Projects → Create project dialog |
| **Component** | Project form key helper |

**Description.** The helper reads "Leave blank — Kanbot will use PRJ.", but creating "Audit Temp Project" with a blank key produced the key **ATP** (derived from the name). The documented fallback is never used.

**Reproduction steps**

1. Open `/projects` → New project.
2. Enter "Audit Temp Project", leave Key blank, create.
3. Read the key in the project header/card.

**Expected.** Key is `PRJ` as documented, or the helper explains name-derived keys.

**Actual.** Key is `ATP`. (Temp project deleted after the test.)

**Evidence.** `frontend/qa-screenshots/48-new-project-1440.png`, `49-new-project-validation-1440.png`, project header showing "ATP".

**Recommended solution.** Use the documented `PRJ` fallback, or change the hint to "Leave blank — Kanbot will derive a key from the name (e.g., ATP)". Add a test for the blank-key path.

---

#### UIX-010 — Planned sprints cannot be started, edited or deleted from the Sprints page

| Field | Detail |
| --- | --- |
| **Severity** | MEDIUM |
| **Category** | Information architecture / Functionality |
| **Pages** | Sprints, Sprint detail (planned) |
| **Component** | Sprints page cards and planned sprint detail |

**Description.** The Sprints page's only action is "Create sprint". Start/Edit/Delete live only in the Backlog "Planned sprints" shelf. A planned sprint's detail page offers only "Add member" and "Ask AI", and shows a "Plan in the backlog" link instead of management actions.

**Reproduction steps**

1. Open `/:project/sprints`.
2. Note the single action.
3. Open a planned sprint (Sprint 3) detail; check for Start/Edit/Delete.

**Expected.** Sprint lifecycle actions are available where sprints are listed/detailed, or the page clearly delegates to the backlog.

**Actual.** No start/edit/delete on either surface; users must know to return to Backlog.

**Evidence.** `frontend/qa-screenshots/23-sprints-1440.png`, `57-planned-sprint-detail-1440.png`.

**Recommended solution.** Add an overflow menu or buttons for planned sprints on the Sprints page/detail, reusing the existing dialogs. If intentional, make the "Manage in backlog" hand-off explicit and prominent.

---

#### UIX-011 — Sprint 2 shows conflicting completion metrics and an expired "Active" state

| Field | Detail |
| --- | --- |
| **Severity** | MEDIUM |
| **Category** | Data consistency / Copy |
| **Page** | Sprint detail (Sprint 2), Timeline |
| **Component** | Completion card, AI summary, timeline progress |

**Description.** The completion card reports **29%** ("2 of 7 todos"), while the AI summary on the same page and the timeline report **22%** ("6 of 27 points"). The sprint badge says **ACTIVE** while the date line says "Ended yesterday".

**Reproduction steps**

1. Open Sprint 2 detail.
2. Compare the completion card, AI summary progress line and timeline bar.
3. Check the status badge against the date line.

**Expected.** One clearly labelled completion definition (todos vs points) or both shown explicitly; expired active sprints flagged or auto-completed.

**Actual.** 29% vs 22% on the same screen without labels; "ACTIVE" with "Ended yesterday".

**Evidence.** `frontend/qa-screenshots/24-sprint-detail-1440.png`, `40-sprint-detail-summary-saved-1440.png`, `25-timeline-1440.png`.

**Recommended solution.** Label each metric ("by todos" / "by points") or use one definition consistently. Auto-close sprints past their end date, or surface an "Overdue" state with an action.

---

#### UIX-012 — Workspace pages have no skip link

| Field | Detail |
| --- | --- |
| **Severity** | MEDIUM |
| **Category** | Accessibility (WCAG 2.4.1 Bypass Blocks) |
| **Pages** | Projects, Backlog, Board, Sprints, Sprint detail, Timeline, Statuses |
| **Component** | App shell layout |

**Description.** Only the landing page provides "Skip to content". Workspace pages repeat a sidebar with 5+ nav links plus a header on every route, but keyboard users must tab through all of it to reach content; `<main>` has no `id` or `tabindex`.

**Reproduction steps**

1. Open any workspace route and press Tab from the top.
2. Count the stops before main content; look for a skip link.

**Expected.** First focusable is "Skip to main content", which moves focus to `<main id="main" tabindex="-1">`.

**Actual.** No skip link on any workspace page (`skipLink = null`, `mainId = ""` on all six pages sampled).

**Evidence.** Measured across Projects/Backlog/Board/Sprints/Timeline/Statuses; shell screenshots `03-projects-1440.png`, `07-backlog-1440.png`.

**Recommended solution.** Add a visually-hidden-until-focused skip link as the first child of the shell, give `<main>` an id and `tabindex="-1"`, and focus it on activation.

---

#### UIX-013 — Visible labels are missing from accessible names (Label in Name)

| Field | Detail |
| --- | --- |
| **Severity** | MEDIUM |
| **Category** | Accessibility (WCAG 2.5.3) |
| **Pages** | All workspace pages; AI drawer; Timeline |
| **Component** | Account menu buttons, project links, member button, AI quick actions, timeline bars |

**Description.** axe flags `label-content-name-mismatch` wherever `aria-label` overrides visible text without including it. Voice-control users cannot activate controls by their visible label.

**Reproduction steps**

1. Run axe on the workspace pages.
2. Compare each flagged element's accessible name to its visible text.

**Expected.** Accessible name starts with/includes the visible label, adding context afterwards.

**Actual.** (measured across routes)
- Account button: visible "DS" (mobile) / "DS Demo Student demo@kanbot.dev" (desktop); name "Account menu".
- "All projects" link: visible "Kanbot" logo text; name "All projects".
- "Add member" button: name "Add a member to Kanbot Web App".
- Backlog todo title buttons (10 nodes): name is the title only, e.g. "Plan sprint with AI", while visible text is "KAN-14 Plan sprint with AI Plan sprint with AI. Done when it works, …".
- Timeline bars: visible "Sprint 1 80%"; name "Open Sprint 1".

**Evidence.** axe results on every route (`label-content-name-mismatch` serious); `frontend/qa-screenshots/04-account-menu-1440.png`, `52-account-menu-1440.png`, `25-timeline-1440.png`.

**Recommended solution.** Include visible text in the name, e.g. `aria-label="Account menu — Demo Student (demo@kanbot.dev)"`, `aria-label="All projects (Kanbot)"`, `aria-label="Add member to Kanbot Web App"`, `aria-label="KAN-14 — Plan sprint with AI"`, `aria-label="Open Sprint 1 (80% complete)"`. For buttons with icons + text, prefer `aria-labelledby`/text content over overriding labels.

---

#### UIX-014 — ARIA menus do not support arrow-key navigation

| Field | Detail |
| --- | --- |
| **Severity** | MEDIUM |
| **Category** | Accessibility / Keyboard |
| **Pages** | Account menu (all pages), Backlog row menu, Board card menu |
| **Component** | `src/components/account-menu.tsx`, `todo-card-menu.tsx`, board/sprint card menus |

**Description.** Elements expose `role="menu"` and `role="menuitem"`, but ArrowDown/ArrowUp do not move focus. Tab moves focus while the menu stays open, mixing disclosure and menu patterns.

**Reproduction steps**

1. Focus the account button and press Enter.
2. Press ArrowDown twice, then Tab, then Escape.
3. Repeat with a backlog row menu.

**Expected.** ArrowDown/ArrowUp cycle items, Home/End jump, Tab closes the menu and moves to the next control, Escape closes and restores focus.

**Actual.** Focus remains on the first item after both ArrowDown presses; Tab advances to the next item with the menu still open; Escape works and restores focus. ax`menu` semantics are therefore misleading.

**Evidence.** Measured key sequences; `frontend/qa-screenshots/04-account-menu-1440.png`, `12-row-actions-menu-1366.png`.

**Recommended solution.** Implement roving tabindex + arrow/Home/End handling and close on Tab, or drop `role="menu"` and use a disclosure/popover pattern with normal tab order. Whichever is chosen, apply it to all menus consistently.

---

#### UIX-015 — Pressing Enter in a subtask field submits and saves the whole todo

| Field | Detail |
| --- | --- |
| **Severity** | MEDIUM |
| **Category** | Functional / Form UX |
| **Page** | Backlog → Todo detail |
| **Component** | Todo edit form / subtask input |

**Description.** Adding a subtask and pressing Enter triggers implicit form submission instead of committing the subtask. The dialog closes and the todo is saved, including the partially entered subtask, with no chance to review other edits.

**Reproduction steps**

1. Open a todo (e.g., KAN-14) → Add subtask.
2. Type a title and press Enter.
3. Observe the dialog closes; reopen the todo.

**Expected.** Enter adds the subtask and keeps the dialog open; only an explicit Save submits the form (or Ctrl/Cmd+Enter if a shortcut is documented).

**Actual.** The whole form submitted and saved; the backlog row showed "0/1 subtasks · Audit subtask temp". The temporary subtask was removed and the todo restored after the test.

**Evidence.** `frontend/qa-screenshots/65-todo-subtasks.png`, `67-todo-subtask-saved.png`; observed dialog close and persistence.

**Recommended solution.** Handle Enter in the subtask input with `preventDefault` and the add-subtask action; keep form submission bound to the Save button. Consider a visible "Add" button/confirmation per subtask row.

---

#### UIX-016 — Board columns overflow with no scroll affordance

| Field | Detail |
| --- | --- |
| **Severity** | MEDIUM |
| **Category** | Responsive / Usability |
| **Page** | Board |
| **Component** | Board column scroller |

**Description.** Six columns of 284 px sit in a horizontal scroller. At 1440×900 the scroller is 1751 px wide inside 1164 px, so 2 columns are fully off-screen; at 320 only one column is visible. There are no arrows, fade/shadow cues, column count, or scroll hint.

**Reproduction steps**

1. Open the board at 1440 and at 320.
2. Observe visible columns and look for scroll controls/indicators.
3. Try keyboard-only navigation between columns.

**Expected.** Obvious horizontal-scroll affordance (shadow/fade, arrows, "1–4 of 6", or snap) or a responsive column switcher.

**Actual.** No scroll UI (`navButtons = []`); 4 of 6 columns visible at 1440; 1 visible at 320; max scroll 587 px at 1440.

**Evidence.** `frontend/qa-screenshots/18-board-1440.png`, `73-board-320.png`, `19-board-card-menu-1440.png`.

**Recommended solution.** Add gradient edge shadows plus previous/next column buttons and a column count; enable scroll-snap; label the scroller region. Ensure the scroll container is keyboard-scrollable and that off-screen cards are reachable.

---

#### UIX-017 — Password visibility buttons are 18×18 px (target-size failure)

| Field | Detail |
| --- | --- |
| **Severity** | MEDIUM |
| **Category** | Accessibility (WCAG 2.5.8 Target Size, AA) |
| **Pages** | Login, Register |
| **Component** | Password fields → Show/Hide password |

**Description.** axe reports a serious `target-size` violation: each eye button is 18×18 px with 18 px of safe space, below the 24×24 minimum.

**Reproduction steps**

1. Open `/login` or `/register` at 320 or 1440.
2. Run axe or measure the Show password button.

**Expected.** At least 24×24 px (44×44 recommended for touch).

**Actual.** Two buttons at 18×18 px on Register; one on Login.

**Evidence.** `frontend/qa-screenshots/45-login-320.png`, `79-register-1440.png`; axe `target-size` failure.

**Recommended solution.** Give the button a ≥24×24 (ideally 44×44) hit area with padding/negative margins so the icon stays 18 px; ensure spacing from the field edge.

---

#### UIX-018 — Destructive confirmations are dialogs, not alertdialogs, and inline delete does not take focus

| Field | Detail |
| --- | --- |
| **Severity** | MEDIUM |
| **Category** | Accessibility (dialog semantics) |
| **Pages** | Projects, Backlog, Statuses, Sprints |
| **Component** | Delete project/status/sprint/todo confirmations |

**Description.** Destructive confirmations use `role="dialog"` and correctly focus the safe action (e.g., "Keep project"), but they are not announced as urgent (`alertdialog`), and the inline "Delete todo" confirmation inside the detail modal does not move focus into the confirmation, so keyboard users may not know it appeared.

**Reproduction steps**

1. Trigger project delete; inspect role and initial focus.
2. In Todo detail, click Delete; inspect where focus goes.

**Expected.** `role="alertdialog"` with `aria-labelledby`/`aria-describedby`, focus on the safe action, and focus moved into the inline confirmation when it opens.

**Actual.** Project/status/sprint confirmations: `role="dialog"`, focus on Keep/Cancel (good). Inline todo delete: `role="dialog"` and focus stays on the Delete button.

**Evidence.** `frontend/qa-screenshots/16-delete-todo-confirm-1366.png`, `29-delete-status-confirm-1440.png`, `33-delete-project-1440.png`, `50-delete-temp-project-1440.png`.

**Recommended solution.** Use `role="alertdialog"` for destructive confirmations, associate the warning text, and move focus into the inline confirmation with Escape returning to Delete.

---

#### UIX-019 — Mobile planned-sprint Start button can be icon-only with no accessible name

| Field | Detail |
| --- | --- |
| **Severity** | MEDIUM (latent; currently masked by active sprint) |
| **Category** | Accessibility / Responsive |
| **Page** | Backlog → Planned sprints (320 px) |
| **Component** | `src/features/sprints/components/planned-sprint-section.tsx` |

**Description.** The Start sprint label uses `hidden sm:inline`, leaving an icon-only 33×32 button at 320 px. A `title` is rendered only when an active sprint blocks the action; with no active sprint, the button would have no accessible name.

**Reproduction steps**

1. At 320, inspect the Start sprint button in the planned shelf.
2. Check its accessible name with and without an active sprint.

**Expected.** The button always has an explicit `aria-label="Start Sprint 3"` (plus a tooltip).

**Actual.** Visible text hidden; accessible name currently comes from the `title` attribute that exists only because Sprint 2 is active. Source confirms no `aria-label`.

**Evidence.** `frontend/qa-screenshots/58-backlog-320-planned.png`; source `planned-sprint-section.tsx`.

**Recommended solution.** Add a stable `aria-label` including the sprint name, independent of the blocked state; keep the tooltip for sighted users.

---

### LOW

---

#### UIX-020 — Landing H1 text is missing a space: "sprint,not"

| Field | Detail |
| --- | --- |
| **Severity** | LOW |
| **Category** | Content / Accessibility |
| **Page** | Landing |
| **Component** | Hero heading |
| **Description** | The H1 accessible/visible text is `Ship the sprint,not the spreadsheet.` because the line break provides no whitespace. |
| **Reproduction** | Open `/`; read the H1 via accessibility tree or select the text. |
| **Expected / Actual** | "Ship the sprint, not the spreadsheet." / missing space after the comma. |
| **Evidence** | `frontend/qa-screenshots/01-landing-1440.png`, `43-landing-320.png`. |
| **Recommended solution** | Include a space before the line break, or use an `aria-label` on the H1. |

---

#### UIX-021 — Landing header navigation disappears on mobile with no menu

| Field | Detail |
| --- | --- |
| **Severity** | LOW |
| **Category** | Responsive / Navigation |
| **Page** | Landing |
| **Component** | Header nav |
| **Description** | At 320/375 the `Product`, `Features`, `How it works` links have 0×0 boxes and are not focusable, and there is no hamburger/menu replacement. The sections remain reachable only by scrolling. |
| **Reproduction** | Open `/` at 320; Tab through the header and inspect nav links. |
| **Expected / Actual** | A compact mobile nav or menu / nav removed with no alternative. |
| **Evidence** | `frontend/qa-screenshots/43-landing-320.png`; measured 0×0 links. |
| **Recommended solution** | Add a mobile menu (or a compact anchor row) or remove the nav from the DOM rather than leaving zero-size links. |

---

#### UIX-022 — Landing skip link scrolls but does not move focus

| Field | Detail |
| --- | --- |
| **Severity** | LOW |
| **Category** | Accessibility (focus management) |
| **Page** | Landing |
| **Component** | Skip link / `<main>` |
| **Description** | Activating "Skip to content" updates the hash and scrolls, but focus lands on `BODY` because `<main>` lacks `tabindex="-1"`; the next Tab goes to the first CTA inside main. |
| **Reproduction** | Tab once, press Enter, inspect `document.activeElement`, then Tab. |
| **Expected / Actual** | Focus moves to main / focus stays on body (scroll only). |
| **Evidence** | Measured hash `#main`, active `BODY`, `mainTabIndex = -1`; scroll moved to y=65. |
| **Recommended solution** | Add `tabindex="-1"` to `<main>` and call `.focus()` on skip activation (or use a focusable wrapper). |

---

#### UIX-023 — Success feedback is inconsistent (many mutations produce no toast)

| Field | Detail |
| --- | --- |
| **Severity** | LOW |
| **Category** | UX consistency |
| **Pages** | Projects, Backlog, Statuses, Sprints |
| **Component** | Toaster usage |
| **Description** | Quick-add and todo delete show toasts, but project create/delete, status create/delete/reorder, sprint create, todo save and summary save produce no toast or live confirmation. |
| **Reproduction** | Create/delete a project, status and sprint; watch for `role="status"` messages. |
| **Expected / Actual** | Consistent confirmation pattern / only some actions confirm. |
| **Evidence** | Dialog screenshots; measured toast arrays empty after project/status/sprint mutations. |
| **Recommended solution** | Adopt a consistent toast policy for create/update/delete (with undo where possible), or intentionally rely on inline state and document it. |

---

#### UIX-024 — Duplicated active-sprint warning pushes all backlog rows below the fold

| Field | Detail |
| --- | --- |
| **Severity** | LOW |
| **Category** | UX / Density |
| **Page** | Backlog at 1366×768 |
| **Component** | Planned sprints shelf |
| **Description** | The shelf is ~402 px tall and repeats `"Sprint 2" is still active. Complete it before starting another sprint.` in every planned card. The first backlog row starts at y=788, so no work item is visible above the fold. |
| **Reproduction** | Open backlog at 1366×768; note shelf height and first row position. |
| **Expected / Actual** | One section-level warning and at least one backlog row visible / duplicated warning; zero rows visible. |
| **Evidence** | `frontend/qa-screenshots/08-backlog-1366.png`, `58-backlog-320-planned.png`; measured y=788. |
| **Recommended solution** | Show the blocking warning once at the section header; tighten card padding or collapse the shelf by default when a sprint is active. |

---

#### UIX-025 — "Last updated first" is static text that looks like a sort control

| Field | Detail |
| --- | --- |
| **Severity** | LOW |
| **Category** | UX / Affordance |
| **Page** | Projects |
| **Component** | Projects list header |
| **Description** | The label is a `<p>` inside a flex row; there is no sort control, yet the copy reads like a selected sort option. |
| **Reproduction** | Open `/projects`; try to interact with "Last updated first". |
| **Expected / Actual** | A real sort select or plain descriptive copy / non-interactive label that implies control. |
| **Evidence** | `frontend/qa-screenshots/03-projects-1440.png`; DOM: `P` with no role/tabindex. |
| **Recommended solution** | Make it a sort `<select>` (last updated, name, created) or reword to "Sorted by last updated". |

---

#### UIX-026 — Soft 404s return HTTP 200

| Field | Detail |
| --- | --- |
| **Severity** | LOW |
| **Category** | Technical SEO / Error handling |
| **Pages** | Unknown route, invalid project |
| **Component** | SPA routing |
| **Description** | `/this-route-does-not-exist` and `/projects/not-a-real-id/backlog` render friendly error pages but return HTTP 200. Search engines and monitoring may treat them as valid pages. |
| **Reproduction** | Request both URLs and inspect the HTTP status. |
| **Expected / Actual** | HTTP 404 (or 410) with the error UI / HTTP 200. |
| **Evidence** | `frontend/qa-screenshots/74-404-route.png`, `75-invalid-project.png`; measured status 200. |
| **Recommended solution** | Return a real 404 from the server/SPA fallback for unknown routes; keep the friendly UI. |

---

#### UIX-027 — Each timeline sprint creates duplicate tab stops

| Field | Detail |
| --- | --- |
| **Severity** | LOW |
| **Category** | Accessibility / Keyboard efficiency |
| **Page** | Timeline |
| **Component** | Sprint name link + progress bar link |
| **Description** | Every sprint contributes a name link (165×20) and a separate bar link (389×28) plus planned-sprint "Add dates" links, producing redundant focus stops and verbose navigation. |
| **Reproduction** | Tab through the timeline and record focus order. |
| **Expected / Actual** | One composite link per sprint / two links per sprint plus extra stops. |
| **Evidence** | Focusable list measured (`Sprint 1`, `Open Sprint 1`, `Sprint 2`, `Open Sprint 2`, …). |
| **Recommended solution** | Make the name and bar one link (wrap both), or mark the decorative duplicate `aria-hidden`/`tabindex="-1"`. |

---

#### UIX-028 — AI "Create todos" Cancel silently discards generated drafts

| Field | Detail |
| --- | --- |
| **Severity** | LOW |
| **Category** | UX / Data loss |
| **Page** | AI drawer → Create todos |
| **Component** | Create-todos dialog |
| **Description** | After generating 11 drafts, Cancel/Escape closes immediately and discards all drafts with no confirmation or recovery. The copy does say nothing is saved until review, so this is a polish issue rather than a correctness bug. |
| **Reproduction** | Open AI → Create todos, generate, click Cancel; reopen. |
| **Expected / Actual** | Confirm discard or preserve drafts for the session / drafts vanish silently. |
| **Evidence** | `frontend/qa-screenshots/37-ai-create-todos-draft-1440.png`. |
| **Recommended solution** | Show a discard confirmation when drafts exist, or persist drafts in the drawer until explicitly cleared. |

---

### SUGGESTIONS

---

#### S-01 — Add type-to-confirm for project deletion

| Field | Detail |
| --- | --- |
| **Severity** | SUGGESTION |
| **Category** | Safety |
| **Page** | Projects → Delete project |
| **Component** | Delete confirmation |
| **Description** | Deleting a project permanently removes every todo and sprint. The confirmation is a single click on "Delete project" (initial focus is on Keep, which is good). |
| **Reproduction** | Projects → Delete → observe one-click confirmation. |
| **Expected / Actual** | Type the project name/key to confirm / single click. |
| **Evidence** | `frontend/qa-screenshots/33-delete-project-1440.png`, `50-delete-temp-project-1440.png`. |
| **Recommended solution** | Require typing the project key or name for cascade deletions; keep the safe default focus. |

---

#### S-02 — Provide "Remove summary" or undo for AI summaries

| Field | Detail |
| --- | --- |
| **Severity** | SUGGESTION |
| **Category** | AI UX |
| **Pages** | Sprint detail / Summarize dialog |
| **Component** | AI summary card |
| **Description** | Once generated, a summary has no delete affordance; Regenerate overwrites it. This makes experimentation risky. |
| **Reproduction** | Generate a summary; look for a remove/undo action. |
| **Expected / Actual** | Remove/undo available / only Regenerate. |
| **Evidence** | `frontend/qa-screenshots/40-sprint-detail-summary-saved-1440.png`. |
| **Recommended solution** | Add a kebab menu with Remove summary (with confirm/undo) and keep prior versions if cheap. |

---

#### S-03 — Confirm discarding AI-generated drafts

| Field | Detail |
| --- | --- |
| **Severity** | SUGGESTION |
| **Category** | AI UX |
| **Page** | AI → Create todos / Plan sprint |
| **Component** | Draft dialogs |
| **Description** | Both flows generate substantial editable content (11 drafts/33 selects; a 6-todo plan) and discard it on Cancel without warning. |
| **Reproduction** | Generate drafts, press Cancel/Escape. |
| **Expected / Actual** | Discard confirmation when edits exist / immediate discard. |
| **Evidence** | `frontend/qa-screenshots/37-ai-create-todos-draft-1440.png`, `39-ai-plan-sprint-draft-1440.png`. |
| **Recommended solution** | Track dirty state and confirm "Discard drafts?"; optionally allow saving drafts locally. |

---

#### S-04 — Show friendly status names and localized dates instead of internal keys

| Field | Detail |
| --- | --- |
| **Severity** | SUGGESTION |
| **Category** | Content / i18n |
| **Pages** | Statuses, Sprint detail, Timeline |
| **Component** | Status metadata and date formatting |
| **Description** | Status rows display internal keys (`todo`, `in_review`) beneath names; dates and some UI strings remain English in Arabic mode. |
| **Reproduction** | Open Statuses; switch to Arabic and inspect dates/status metadata. |
| **Expected / Actual** | Friendly, localized metadata / raw keys and English dates. |
| **Evidence** | `frontend/qa-screenshots/26-statuses-1440.png`, `73-statuses-320.png`, `59-backlog-ar-1440.png`. |
| **Recommended solution** | Hide keys behind a details view, use localized labels/date formatting (`Intl.DateTimeFormat`), and translate sprint/date text. |

---

#### S-05 — Increase 9–10 px badge and label sizes

| Field | Detail |
| --- | --- |
| **Severity** | SUGGESTION |
| **Category** | Readability / Visual design |
| **Pages** | Backlog, Board, Sprints, Timeline, Sprint detail |
| **Component** | Type/priority/status badges, timeline labels |
| **Description** | Several badges and timeline labels render at 9–10 px (7.5 pt), which is hard to read and drives many contrast failures. |
| **Reproduction** | Inspect computed font sizes on badges and timeline bar labels. |
| **Expected / Actual** | ≥12 px for metadata / 9–10 px. |
| **Evidence** | axe font-size reports (7.5 pt / 6.8 pt); screenshots `07`, `25`, `53`. |
| **Recommended solution** | Raise metadata to 11–12 px, use medium/semibold weight, and re-check contrast with the new sizes. |

---

## 4. Responsive Results

No page-level horizontal overflow was found at any of the seven viewports on any route. Scrollers are contained inside Board and Timeline. The table below summarises layout behaviour and anomalies.

| Page | 320×667 | 375×812 | 430×932 | 768×1024 | 1366×768 | 1440×900 | 1920×1080 | Notable issues |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Landing | No overflow; header nav gone; CTAs stack | Same | Same | Nav visible | Fine | Fine | Fine | UIX-021, UIX-020 |
| Login / Register | No overflow; form fits; eye 18×18 | Same | Same | Centered | Fine | Fine | Fine | UIX-017, UIX-006, UIX-002 |
| Projects | 1 column; header actions wrap and fit | 1 col | 2 col | 2 col | 3 col | 3 col | 4 col | No clipping; static sort label |
| Backlog | Header wraps to two rows; shelf heavy; icon-only Start | Shelf visible; row menu clipped below | Fine | Sidebar off-canvas | 0 rows above fold (y=788); menu overflow | Fine layout | Fine | UIX-001, UIX-019, UIX-024 |
| Board | 1 of 6 columns visible; internal scroll 1766/286 | 1 of 6 | 1 col | Sidebar drawer | 4 of 6; card menu fits | 4 of 6 (1751/1164) | Horizontal scroller | UIX-016 |
| Sprints | Cards stack; no overflow | Same | Same | 2 col | 3–4 col | 4 col | 4 col | UIX-010 |
| Sprint detail | Metric grid stacks; no overflow | Same | Same | 2 col | Fine | Fine | Fine | UIX-011, UIX-018 |
| Timeline | Internal scroller 640/284; bars 180–193 px | Scrolls | Scrolls | Fits | Fits | Fits | Fits | Duplicate focus stops, dark contrast |
| Statuses | Raw path wraps to 2 lines; cards stack | Same | Same | 2 col | Fine | Fine | Fine | UIX-008 |
| 404 / invalid project | Fits | Fits | Fits | Fits | Fits | Fits | Fits | UIX-026 |

**Responsive summary.** The shell degrades cleanly: the sidebar becomes an off-canvas drawer at <1024, mains go full width, headers wrap at 320, and the todo modal fits 320×667 with a sticky footer and an inner 353 px scroll area (content 1180 px). The main responsive gaps are not overflow but affordance and keyboard handling: the board's hidden columns have no cue, the closed drawer is still tabbable, and the row menu ignores available space.

---

## 5. Accessibility Results

### 5.1 Automated scans (axe-core 4.14, WCAG 2.0/2.1/2.2 A+AA + best practice)

| Page | Light-mode violations | Dark-mode violations |
| --- | --- | --- |
| Landing | 0 | 0 |
| Login | `target-size` (1) | Not separately scanned (same control sizes) |
| Register | `target-size` (2) | Not separately scanned |
| Projects | `label-content-name-mismatch` (1) | Same |
| Backlog | Contrast (18) + `label-content-name-mismatch` (13) | No contrast failures; `label-content-name-mismatch` persists |
| Board | Contrast (9) + `label-content-name-mismatch` (3) | No contrast failures; `label-content-name-mismatch` persists |
| Sprints | Contrast (3) + `label-content-name-mismatch` (3) | No contrast failures; label mismatch persists |
| Timeline | Contrast (4) + `label-content-name-mismatch` (5) | Contrast (3: 1.47, 3.01, 4.06) + label mismatch |
| Statuses | Contrast (2) + `label-content-name-mismatch` (3) | No contrast failures; label mismatch persists |
| Sprint detail | Contrast (9) + `definition-list` (1) + `label-content-name-mismatch` (3) | `definition-list` + label mismatch persist |

The `definition-list` violation comes from `<dl>` cards in Sprint detail whose direct children are `<div><p>` rather than `<dt>/<dd>`.

### 5.2 Keyboard and focus checks

| Check | Result |
| --- | --- |
| Visible focus ring on primary controls | Pass — consistent 2 px indigo ring (cards, menu triggers, timeline bars, buttons) |
| Dialogs trap focus (todo detail, AI drawer, summaries) | Pass — `aria-modal="true"`, focus contained, Escape restores focus (except inline delete, UIX-018) |
| Menu Escape behaviour | Pass — closes and restores focus to trigger |
| Menu arrow-key behaviour | Fail — ArrowDown/ArrowUp do nothing (UIX-014) |
| Closed mobile drawer removed from tab order | Fail — off-screen links remain tabbable (UIX-003) |
| Focus enters mobile drawer on open | Fail — remains on "Open menu" (UIX-003) |
| Background scroll lock behind drawer | Fail — page scrolls to 900 px with drawer open (UIX-003) |
| Skip link on workspace pages | Fail — absent (UIX-012) |
| Landing skip link moves focus | Partial — scrolls, focus stays on BODY (UIX-022) |
| Error focus/announcement | Fail — focus stays on submit, no live region (UIX-006) |
| Tab order of dialogs | Pass — linear order; focus starts on the first field or safe action |
| Keyboard status change on backlog | Pass — row menu offers `menuitemradio` statuses |
| Keyboard move between board columns | Fail — drag-only; card menu has no status options (see UIX-016/UIX-014) |

### 5.3 WCAG 2.2 AA checklist (observed scope)

| Criterion | Status | Notes |
| --- | --- | --- |
| 1.1.1 Non-text Content | Pass | No broken images; landing brand images use empty alt beside text (acceptable decorative pattern). |
| 1.3.1 Info and Relationships | Partial | Form labels correct; Sprint detail `<dl>` misuse; duplicate H1 on Statuses. |
| 1.3.5 Identify Input Purpose | Pass | Email/password/name autocomplete attributes present. |
| 1.4.1 Use of Color | Partial | Status conveyed by text as well as color; timeline uses color plus labels. |
| 1.4.3 Contrast (Minimum) | **Fail** | Widespread accent/status failures (UIX-004). |
| 1.4.4 Resize Text | Not tested | No browser zoom/OS text scaling run. |
| 1.4.10 Reflow | Pass (320 width) | No page-level horizontal overflow at 320 CSS px; contained scrollers remain. |
| 1.4.11 Non-text Contrast | Not tested | Not scanned separately. |
| 2.1.1 Keyboard | **Partial fail** | Drag-only board moves, mobile drawer, menu arrows. |
| 2.1.2 No Keyboard Trap | Pass | No traps found; dialogs exit with Escape. |
| 2.4.1 Bypass Blocks | **Fail** | No skip link in the workspace (UIX-012). |
| 2.4.2 Page Titled | **Fail** | Identical title on every route (UIX-007). |
| 2.4.3 Focus Order | Partial | Drawer and inline delete focus fail; dialogs otherwise linear. |
| 2.4.4 Link Purpose | Partial | Timeline labels hide visible progress; icon links have names. |
| 2.4.6 Headings and Labels | Partial | Duplicate H1 on Statuses; otherwise descriptive. |
| 2.4.7 Focus Visible | Pass | Clear 2 px focus rings. |
| 2.5.3 Label in Name | **Fail** | Account/project/Add member/AI actions/timeline (UIX-013). |
| 2.5.8 Target Size (Minimum) | **Fail** | 18×18 password toggles; some 20 px inline timeline links (UIX-017). |
| 3.1.1 Language of Page | Pass | `lang` set correctly (en/ar). |
| 3.1.2 Language of Parts | **Fail** | English UI inside `lang="ar"` pages (UIX-002). |
| 3.2.3 Consistent Navigation | Pass | Workspace nav order is stable. |
| 3.2.4 Consistent Identification | Pass | Components behave consistently. |
| 3.3.1 Error Identification | Partial | Errors described and associated, but not announced (UIX-006). |
| 3.3.2 Labels or Instructions | Pass | Labels and hints present; key hint has a content bug (UIX-009). |
| 3.3.3 Error Suggestion | Pass | Messages explain fixes (e.g., date order, label limits). |
| 3.3.7 Redundant Entry | Not applicable | No multi-step workflows requiring re-entry. |
| 4.1.2 Name, Role, Value | **Fail** | Label-in-name and incomplete menu patterns (UIX-013/014). |
| 4.1.3 Status Messages | Partial | Toasts use `role="status"`; many mutations are silent (UIX-023). |

**Structural observations.** Focus rings are visible on cards, menu triggers and timeline links. Forms use real `<label for>` associations and `aria-invalid`/`aria-describedby`. `prefers-reduced-motion` is handled in `src/index.css` (a `reduce` block exists at line ~485). No duplicate IDs or broken images were found on the pages sampled. Toasts use a polite live region.

**Not tested for accessibility.** Screen-reader output, browser zoom/reflow at 200–400%, forced-colors/high-contrast mode, voice control, switch access, and cross-browser AT combinations.

---

## 6. Recommendations

### P0 — fix before any public/AA claim

1. **Portal and flip the row action menu**, clamp to the viewport, and add a last-row regression test (UIX-001).
2. **Finish or gate Arabic.** Complete auth + workspace catalogs, including validation/toasts/dates; add a missing-key CI check (UIX-002).
3. **Rebuild the mobile drawer**: inert when closed, dialog semantics + focus trap + scroll lock when open, expanded-state on the trigger, restore focus (UIX-003).
4. **Rework accent/status tokens** for 4.5:1 in both themes, raise 9–10 px metadata to ≥12 px, and add axe as a PR gate (UIX-004).
5. **Make AI summary persistence explicit**: Save/Discard or auto-save copy + Remove/Undo (UIX-005, S-02).

### P1 — accessibility and form reliability

6. Focus the first invalid field and announce errors via a live region (UIX-006).
7. Add route-specific document titles (UIX-007).
8. Add a workspace skip link with a focusable main target (UIX-012), and fix the landing skip link (UIX-022).
9. Correct accessible names to include visible text for the account menu, project links, member button, backlog todo rows and timeline bars (UIX-013).
10. Implement arrow-key navigation or switch to a disclosure pattern for all menus (UIX-014).
11. Add keyboard alternatives for board status moves (status submenu on cards) (UIX-016/UIX-014).
12. Enlarge password toggles to ≥24×24 (ideally 44×44) (UIX-017).
13. Use `alertdialog` for destructive confirmations and move focus into inline delete (UIX-018).
14. Add a stable `aria-label` to the mobile Start sprint button (UIX-019).

### P2 — consistency and information architecture

15. Fix the Statuses page heading/breadcrumb and remove the raw route path (UIX-008).
16. Align the blank-key hint with actual key generation (UIX-009).
17. Expose sprint start/edit/delete on the Sprints page and planned sprint detail (UIX-010).
18. Label completion metrics consistently and handle overdue active sprints (UIX-011).
19. Prevent Enter from submitting the todo form while editing subtasks (UIX-015).
20. Add board scroll affordances (edge shadows, arrows, count, snap) (UIX-016).
21. Adopt a consistent success-feedback policy (UIX-023).
22. Reduce the planned-sprint shelf footprint and de-duplicate the active-sprint warning (UIX-024).
23. Return real 404s for unknown routes and invalid projects (UIX-026).

### P3 — polish

24. Fix the landing H1 space and mobile nav (UIX-020/021).
25. Replace the static sort label with a real control (UIX-025).
26. De-duplicate timeline focus stops (UIX-027).
27. Confirm discard for AI drafts (UIX-028/S-03).
28. Add type-to-confirm for project deletion (S-01) and friendly status metadata (S-04).

### Suggested regression checklist

- Open the **last** backlog row's menu at 1366×768 and 320×667; assert every item is inside the viewport and clickable.
- Switch to Arabic; assert login/register/backlog/board/sprints/sprint detail contain no English UI strings and that `lang`/`dir` are correct.
- At 375, Tab with the drawer closed (no off-screen focus), open it (focus enters, Tab trapped, background cannot scroll), Escape (focus restored).
- Run axe in light and dark on all routes; fail on `color-contrast`, `label-content-name-mismatch`, `target-size`, `definition-list`.
- Submit every form empty and with invalid data; assert focus moves to the first error and the error is in a live region.
- Navigate all routes; assert unique titles and a working skip link.
- Press Enter in a subtask field; assert the dialog stays open and only the subtask is added.

---

## 7. Final Assessment

**Strengths**

- Core flows work end-to-end: authentication, project/backlog/sprint/status CRUD, filtering, quick create, drag-and-drop persistence, mock AI generation.
- Strong visual consistency and component reuse; clear layout hierarchy; coherent light/dark themes.
- Good foundational form accessibility (labels, autocomplete, `aria-invalid`/`aria-describedby`, clear inline messages).
- Dialogs generally manage focus well, focus rings are visible, Escape restores focus, and toasts use a polite live region.
- Friendly, specific empty/error states (404, missing project, filtered backlog); no crashes or unexpected console errors (only the expected 409 duplicate-key and 404 invalid-project API responses).

**Weaknesses**

- Accessibility is not AA-ready: contrast, label-in-name, target sizes, page titles, skip links, menu keyboard patterns, and mobile drawer focus/scroll management all fail.
- Arabic is a shell-only translation, creating mixed-language RTL screens.
- One layout bug (row menu placement) materially blocks actions on lower backlog rows.
- AI summary saving contradicts its own review copy, and Cancel is misleading.
- Secondary UX inconsistencies (toasts, sprint management placement, metric definitions, static sort label) add friction.

**Release readiness.** The app is functionally usable for an English, mouse-and-keyboard desktop user with normal vision. It should not be presented as WCAG 2.2 AA compliant, and the Arabic locale should be considered a preview until fully translated. Fixing the five HIGH findings and the P1 accessibility items would materially close the gap; the remaining items are polish and consistency work.

**Test-data hygiene.** All mutations were performed against the isolated database. The temporary project (`Audit Temp Project`), temporary status (`Audit Temp Status`) and temporary todo (KAN-27) were deleted; the temporary subtask on KAN-14 was removed and the todo restored; KAN-11 was returned to "In review". The only residual audit artifact is a mock AI summary on Sprint 2 in `/tmp/kanbot-audit/db.json`, which has no delete affordance in the UI (reported as UIX-005/S-02). The user's original servers on ports 4000/5173 and the production database were not touched.

### Evidence index

Screenshots are in `frontend/qa-screenshots/` (84 files, numbered `01`–`83`; `14` and `66` are absent, and `73` has four viewport variants). Key references:

- **Landing:** `01`, `43`, `44`
- **Auth:** `02`, `45`, `46`, `47`, `79`, `80`, `60`, `83`
- **Projects / dialogs:** `03`, `05`, `06`, `48`, `49`, `50`, `32`, `33`, `30`, `31`
- **Backlog / menus / modals:** `07`–`17`, `41`, `42`, `58`, `59`, `62`–`67`, `69`–`71`, `76`, `77`, `82`
- **Board:** `18`–`22`, `61`, `73-board-320`
- **Sprints:** `23`, `24`, `40`, `55`, `56`, `57`, `81`
- **Timeline / dark:** `25`, `51`, `53`, `54`, `73-timeline-320`
- **Statuses:** `26`–`29`, `68`, `73-statuses-320`, `78`
- **AI:** `34`–`39`, `72`
- **Error routes:** `74`, `75`
