# Project timeline

A read-only Gantt view of a project: dated sprints become bars on a shared date
axis, and todo due dates become markers on their sprint's row. The page is
frontend-only and adds no API endpoints — it reads the sprint list and project
todos that the backlog and board already cache.

## Route

| Path | Screen |
|---|---|
| `/projects/:projectId/timeline` | Project timeline (Gantt chart, undated sprints, empty state) |

The sidebar's **Timeline** entry is a real `NavLink`, so the current page is
highlighted in the project workspace.

## Data flow

- `useSprints(projectId)` and `useProjectTodos(projectId)` are the same cached
  queries used by the sprint shelf and board. Opening the timeline normally
  costs no request.
- `buildTimelineRange` takes every sprint start/end and every todo due date,
  adds today, and pads the window by two days on each side. It returns `null`
  when nothing is dated, which drives the empty state.
- `sprintTimelineRows` keeps only sprints with at least one date (a one-day bar
  when only one is set) and sorts them chronologically.
- Todos with a due date are grouped by date into one marker per day. A marker is
  overdue when its date is in the past and at least one todo on it is not done.
- Dated todos whose sprint has no dates fall into the final **Backlog &
  unscheduled** row, so no due date is silently dropped.

## Interaction

- Sprint bars and row names link to `/projects/:projectId/sprints/:sprintId`.
- Due markers open the existing backlog `TodoFormDialog` (BL-3); editing is not
  duplicated here.
- Sprints without dates are listed under the chart with a link to the sprints
  page, where dates can be added.
- The chart scrolls horizontally on narrow screens inside a `min-w-[640px]`
  canvas while the page body stays put.

## Layout and theming

- Positions use `insetInlineStart`, so the axis and bars mirror correctly in
  RTL (Arabic) without separate code paths.
- Bar colour and fill come from `TIMELINE_BAR_STYLES` /
  `TIMELINE_BAR_FILL_STYLES`: planned is dashed and muted, active uses the
  project tone, completed uses the done token. The fill width shows progress.
- Grid lines, the today marker, the axis, and the legend all use design tokens,
  so light and dark themes work without component-level colour overrides.

## Files

```
features/timeline/
├── components/
│   ├── timeline-chart.tsx        # Gantt rows, axis, due markers, legend
│   ├── timeline-empty-state.tsx  # no dates anywhere in the project
│   ├── timeline-skeleton.tsx     # chart-shaped loading placeholder
│   └── undated-sprints.tsx       # sprints that cannot be placed on the axis
├── constants/timeline.constants.ts # page copy and bar style tokens
├── lib/
│   └── timeline.ts               # range, ticks, positions, rows, due groups
├── pages/project-timeline-page.tsx # data loading, states, todo dialog
├── tests/
│   ├── timeline.lib.test.ts      # pure range/position/grouping logic
│   └── timeline.test.tsx         # chart render, marker dialog, empty state
└── index.ts
```

## Tests

`npm test` from `frontend/` runs both suites:

- `timeline.lib.test.ts` covers the date range (padding, today, `null` when
  empty), percentage/span clamping, tick intervals, chronological sprint rows,
  and due grouping with overdue detection.
- `timeline.test.tsx` renders the route against a mocked API and checks dated
  sprint bars and links, due markers, the today label, the backlog row, the
  undated sprint list, opening a todo from a marker, and the empty state.
