# Landing page

The public marketing page rendered at `/`.

## Why it exists

Signed-out visitors used to be redirected straight to `/login`. `/` now explains
what Kanbot is before asking for an account, while signed-in visitors still get
a one-click route into their workspace.

## Session-aware CTAs

`LandingHeader`, `LandingHero` and `FinalCta` read `useAuthSession()`:

| Visitor | Primary action | Secondary action |
|---|---|---|
| Signed out | `/register` | `/login` |
| Signed in | `/projects` | — |

The footer always exposes sign in, create account and workspace links; the
guest-only routes redirect signed-in users, so the links stay safe either way.

## Sections

| Section | File | Anchor |
|---|---|---|
| Sticky header | `components/landing-header.tsx` | — |
| Hero + board mock | `components/landing-hero.tsx`, `components/board-preview.tsx` | `#product` |
| Feature grid | `components/feature-section.tsx` | `#features` |
| Three-step workflow | `components/how-it-works.tsx` | `#how` |
| AI spotlight | `components/ai-spotlight.tsx` | — |
| Closing CTA | `components/final-cta.tsx` | — |
| Footer | `components/landing-footer.tsx` | — |

`components/landing-link.tsx` renders router links and in-page anchors with the
shared `buttonClasses()` helper, so a `Link` can look like a `Button` without
nesting a `<button>` inside an `<a>`.

## Design notes

- Reuses the existing design tokens, `auth-stage` / `auth-grid-fine` backdrop and
  the app's display font, so light and dark mode work with no extra colours.
- The board mock is decorative (`aria-hidden`) and built from CSS, which keeps it
  sharp at every density and avoids shipping a screenshot.
- Framer Motion entrances/float are driven by `useReducedMotion`; the CSS
  `rise-in` styles are already disabled by the global reduced-motion query.
- Every string lives under `landing.*` in `i18n/locales/en.ts` and `ar.ts`.
- `html { scroll-behavior: smooth }` is applied only when motion is not reduced,
  and sections use `scroll-mt-*` so the sticky header does not cover headings.

## PWA

The installed app starts at `/projects` (`start_url` in `vite.config.ts`) rather
than the landing page, so launching Kanbot goes straight to the workspace.

## Tests

`tests/landing.test.tsx` renders the page in a `MemoryRouter` and checks:

- the hero renders and guest CTAs point at `/register` and `/login`;
- the feature, workflow, AI and closing sections are present;
- signed-in visitors get `/projects` links and no "get started" link;
- Arabic copy renders when the locale store is set to `ar`.
