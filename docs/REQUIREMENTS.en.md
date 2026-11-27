# Kanbot: Requirements (EN)

> **Kanbot** (kanban + bot): *Your sprint board with an AI teammate.* A project and team collaboration app organised around agile sprints, with an AI assistant, online member presence, and Figma-like live cursors.

|                    |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| :----------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Document**       | Product requirements, v1.2 (Groups, Collaboration & Live Presence)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| **Duration**       | 1 week (7 days)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| **Your job**       | Extend the existing frontend and backend to support Groups, memberships, role-based permissions, real-time online presence, and live cursors                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **Backend**        | `kanbot/server` already exists. Extend its API, authorization logic, and authenticated real-time transport to support Groups, memberships, permissions, and project presence.                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **Language**       | English only (no translations, no RTL)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| **Companion docs** | [Implementation plan](https://file+.vscode-resource.vscode-cdn.net/home/ahmad-al-hussien-al-hasan/Desktop/Productions/Kanbot/docs/IMPLEMENTATION-PLAN.en.md) (API design, architecture, day-by-day plan) · Wireframes in [`../design/wireframes`](https://file+.vscode-resource.vscode-cdn.net/home/ahmad-al-hussien-al-hasan/Desktop/Productions/Kanbot/design/wireframes) · Logo in [`../design/logo`](https://file+.vscode-resource.vscode-cdn.net/home/ahmad-al-hussien-al-hasan/Desktop/Productions/Kanbot/design/logo) |

---

## 1. Product overview

### 1.1 Problem

Todo apps are good at lists but bad at answering "what should I work on this week, and how did last week go?". Real agile tools such as Jira can be too heavy for small projects. Writing good todos, planning realistic sprints, and coordinating work with other people also takes time.

### 1.2 Solution

Kanbot gives users:

1. **Real-time presence**: see which members are currently viewing a project and see their live cursor positions on the same project board.
2. **Groups**: shared workspaces where an owner can manage members and organize related projects.
3. **Projects**: containers for a backlog and its sprints. A project can be personal or belong to a group.
4. **A backlog**: all work that is not currently assigned to a sprint, ordered by priority.
5. **Sprints**: short time boxes (usually 2 weeks) with a goal and a set of todos taken from the backlog.
6. **A board** for the active sprint, with the columns **To Do → In Progress → In Review → Done**.
7. **An AI assistant** that can:
   - turn a short feature description into a list of todos,
   - suggest which backlog todos fit in the next sprint,
   - write a summary of a sprint,
   - answer questions about the project in a chat.

### 1.3 Target users and collaboration model

Kanbot supports both individual users and small teams. Every project is created with a private group that holds its members. A project starts personal (owner-only); adding another registered Kanbot user as a member shares that project with them. Groups are created automatically, so there is no separate group-creation step.

Each group has one **Group Owner** and one or more **Members**. The Group Owner acts as the project owner for every project inside that group: they control project settings, members, todos, and sprint lifecycle. Group Members can view shared projects and update only the status of existing todos. They cannot change todo details, reorder or move todos between backlog/sprints, or manage sprints.

A user can belong to multiple groups and can own groups as well as be a member of other groups. Group membership grants access only to projects that belong to that group. On shared projects, users can also see which authorized members are currently present and view those members’ live cursors when they are on the same collaborative board.

### 1.4 Important: there is no UI design

**This project has no UI design and no visual design.** The wireframes in `design/wireframes` are **low-fidelity** and **greyscale**. They only show *what* is on each screen and roughly *where*. They do not show how it should look.

**You choose the UI and the design**: colours, typography, spacing, component library, icons, light/dark theme, animations. Treat this as part of the assignment: pick a direction early (Day 1) and apply it consistently. The Kanbot logo in `design/logo` is provided and may be used, recoloured or replaced.

---

## 2. Glossary

| Term | Meaning |
| :--- | :------ |
| **Group** | A workspace created automatically for a project. It holds the project's owner and members and defines who can access the project. A group starts with only its owner; adding a member shares the project. |
| **Group Owner** | The user who owns a project's group (the project creator). The owner manages the group's members and has full control over the project, its todos, and its sprints. |
| **Group Member** | A user added to a group by its owner. Members can view the project and change the status of existing todos only. |
| **Membership** | The relationship between a user and a group. A user can belong to multiple groups. |
| **Project Presence** | Temporary real-time information showing which authorized group members are currently viewing a specific project. |
| **Online** | A member with an active authenticated connection to the current project. |
| **Away** | A connected member whose project tab is hidden or inactive. |
| **Live Cursor** | A temporary, colored pointer and name label showing another member’s pointer position on the same project board. |
| **Project** | A container for a backlog and its sprints, e.g. "Mobile App Redesign". It can be personal or belong to one group. It has a short **key** (2–6 letters, e.g. `KAN`). |
| **Todo** | One piece of work. Identified by a key like `KAN-12`. Has a type, a priority, story points and a status. |
| **Backlog** | All todos of a project that are **not in any sprint**, in priority order (top = most important). |
| **Sprint** | A time box with a name, goal, start and end date. Status is **planned**, **active** or **completed**. |
| **Active sprint** | The one sprint currently in progress. A project has **at most one** active sprint. |
| **Board** | The active sprint's todos shown in 4 columns by status. |
| **Status** | `todo` (To Do), `in_progress` (In Progress), `in_review` (In Review), `done` (Done). |
| **Story points** | Effort estimate: 1, 2, 3, 5, 8 or 13. Can be empty (not estimated). |
| **Capacity** | How many story points the team thinks it can finish in one sprint. |
| **Carried over** | Todos not finished when a sprint is completed, moved to the backlog or to the next sprint. |
| **Mock mode** | When the backend has no AI key, a built-in rule-based "fake AI" answers instead. All features still work. |

---

## 3. Data at a glance

| Entity | Fields the UI uses |
| :----- | :----------------- |
| **User** | name, email |
| **Group** | name, description, owner, member count, project count, created date |
| **Group Membership** | group id, user id, role (`owner` / `member`), added date |
| **Project** | name, key, description, group id, owner, stats (backlog count, total todos, active sprint) |
| **Todo** | key, title, description, type (`task`/`story`/`bug`), status, priority (`low`/`medium`/`high`/`urgent`), story points, labels, due date, sprint (or backlog), order |
| **Sprint** | name, goal, start date, end date, status, live stats (todos/points done), final stats when completed (incl. carried over), AI summary |

Every project belongs to exactly one group, created together with the project. A group normally backs a single project; the API still allows a group to back multiple projects for legacy data. Group membership grants access to every project in that group. The Group Owner has full project-owner permissions and Group Members have member permissions.

Exact existing entity shapes are in `server/src/types/api.ts` and the [implementation plan §4](IMPLEMENTATION-PLAN.en.md#4-backend-api-design). Group and membership shapes, plus the new endpoints, authorization rules, and real-time presence message contract, must be added to the backend API contract before the frontend relies on them. Presence sessions are ephemeral connection state, not permanent project records.

---

## 4. Functional requirements

Every requirement has an ID and **acceptance criteria (AC)**. The AC are what the reviewer will test.

### 4.1 Authentication (AUTH)

| ID     | Requirement                                             | Acceptance criteria                                                                                                                                                                                                                                                                                                                                                                                                           |
| :----- | :------------------------------------------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AUTH-1 | **Register.** A visitor can create an account.          | Form: name, email, password, confirm password. Client-side validation: all required, valid email, password ≥ 8 characters, confirm matches. Server validation errors (`details[]`) show under the matching field. A 409 shows "An account with this email already exists" under email. The submit button shows a loading state and can't be double-submitted. On success the user is signed in and goes to the projects page. |
| AUTH-2 | **Log in.**                                             | Form: email, password. A 401 shows the server message ("Incorrect email or password.") above the form. On success go to the page the user originally asked for (`?redirect=`), or the projects page.                                                                                                                                                                                                                          |
| AUTH-3 | **Stay logged in.** The session survives a page reload. | The token is persisted (e.g. `localStorage`). On app start, if a token exists, call `GET /auth/me` while showing a full-page loader. Success → signed in. 401 → clear the token and show login.                                                                                                                                                                                                                               |
| AUTH-4 | **Log out.**                                            | Available from the user menu or sidebar. Clears the token and any cached data, then goes to `/login`.                                                                                                                                                                                                                                                                                                                         |
| AUTH-5 | **Auth guard.**                                         | Signed-out users who open any private page are redirected to `/login?redirect=<that page>`. Signed-in users who open `/login` or `/register` are redirected to the app.                                                                                                                                                                                                                                                       |
| AUTH-6 | **Expired session.**                                    | **Any** 401 from any API call except login clears the session and redirects to `/login?redirect=<current page>` with a message "Your session has expired. Please log in again."                                                                                                                                                                                                                                               |

### 4.2 Groups (GRP)

| ID | Requirement | Acceptance criteria |
| :--- | :--- | :--- |
| GRP-1 | **List my groups.** | A Groups page lists every group where the signed-in user is the owner or a member. Each group card shows name, description, role, member count, project count, and the owner's name. Include loading, empty, and error states. |
| GRP-2 | **Automatic group per project.** | Creating a project also creates its private group with the creator as Group Owner. There is no standalone group-creation form; the Groups page is a read-only list of the groups the user owns or belongs to. |
| GRP-3 | **Edit group.** | An auto group follows its project's name and cannot be renamed independently. For any group that backs multiple projects, only the Group Owner can update the name and description. Members see group details in read-only mode. |
| GRP-4 | **Delete group.** | An auto group is deleted together with its project. For any other group, only the Group Owner can delete it. Require a confirmation naming the group and warning that deleting it also deletes all projects, todos, and sprints inside it. This action cannot be undone. |
| GRP-5 | **Add a member.** | The Group Owner can add an existing Kanbot user by email from the project card or the project workspace header. Validate the email and show a clear error if no account exists or the user is already a member. The owner cannot add themselves again. The new member gets access to the project immediately. No invitation email is required in this version. A project created before automatic groups existed gets its backing group on the first invite. |
| GRP-6 | **View members.** | The group overview shows the owner and all members, including name, email, role, and date added. All group members can view this list. |
| GRP-7 | **Remove a member.** | Only the Group Owner can remove a member. Require confirmation. The removed user immediately loses access to all projects and data in that group. The owner cannot remove themselves through this action. |
| GRP-8 | **Leave a group.** | A member can leave a group. Require confirmation and explain that access to all projects in the group will be lost. The Group Owner cannot leave their own group; they must delete it. |
| GRP-9 | **Open a group.** | Selecting a group opens its overview, showing its projects and members. The project workspace sidebar lists the user's groups under the main navigation, and the Groups page lists them all. The selected group is represented in the URL and survives reloads. |

### 4.3 Projects (PRJ)

| ID | Requirement | Acceptance criteria |
| :--- | :--- | :--- |
| PRJ-1 | **List projects.** | The Projects page shows projects the user owns or can access through group membership. Each row/card shows name, key, description, group name, backlog count, and active sprint name (if any). Clearly distinguish projects shared with members from owner-only projects. |
| PRJ-2 | **Create a project.** | Dialog/form: name (required), key (optional, 2–6 letters, uppercased automatically; if empty the server generates one), and description (optional). Every project gets its private group automatically, so there is no group selector. A 409 on key shows "This key is already used" under the key field. After creating, open the new project's backlog. |
| PRJ-3 | **Edit a project.** | Only the project owner can edit name, key, and description. Changing the key does not change existing todo keys (show a short hint). Members see project details as read-only. |
| PRJ-4 | **Delete a project.** | Only the project owner can delete a project. Require a confirmation that names the project and warns that all its todos, sprints, and group memberships will be deleted. Then return to the project list. |
| PRJ-5 | **Switch project.** | A project switcher lists the user's own projects and all projects shared through their groups. The current project is remembered across reloads (the URL contains the project id). A user cannot open a project unless they own it or belong to its group. |

### 4.4 Backlog and todos (BL)

| ID | Requirement | Acceptance criteria |
| :--- | :--- | :--- |
| BL-1 | **See the backlog.** | `/projects/:id/backlog` lists backlog todos in `order`. Each row shows: key, title, type, priority, story points, and labels. A header shows the count and total points. Empty state: "Your backlog is empty". Owners see buttons to create a todo or generate todos with AI. Members see the backlog in read-only mode. |
| BL-2 | **Quick create.** | An inline "+ Create todo" input is available only to the project owner (Group Owner). Typing a title and pressing Enter creates the todo (defaults: task, medium, no points) and keeps focus in the input. Escape cancels. Members do not see this input. |
| BL-3 | **Todo details and permissions.** | Clicking a todo opens a details view (modal or side panel). Owners can edit every field: title, description, type, status, priority, story points (1, 2, 3, 5, 8, 13 or none), labels, due date, and sprint (Backlog or any planned/active sprint). Members see all fields as read-only except **status**, which they can update. Save uses the appropriate API operation. Unsaved owner changes trigger "Discard changes?" when closing. Server validation errors appear under fields. |
| BL-4 | **Delete a todo.** | Only the project owner (Group Owner) can delete a todo. Require confirmation. The todo disappears from the list immediately after a successful response (optimistic UI may be used with rollback). Members do not see the delete action and direct API attempts are rejected. |
| BL-5 | **Reorder the backlog.** | Only the owner can drag and drop backlog rows to change their order (`POST /todos/:id/move` with the new `position`). Use optimistic update with rollback and an error message if the request fails. Members cannot reorder backlog todos. A keyboard alternative or "Move to top / bottom" menu items are required for owners. |
| BL-6 | **Search and filter.** | All authorized users can search by key, title, description, or labels and filter by priority and type. Filters apply to the backlog list. While a filter is active, drag-and-drop reorder may be disabled (show why). |
| BL-7 | **Move between backlog and sprints.** | Only the owner can move a todo to a planned/active sprint or back to the backlog. Members cannot change sprint assignment. |
| BL-8 | **Member status update.** | A group member can change the status of an existing todo from its details view or from a board card. The member update operation must accept only the `status` field; attempts to change title, description, priority, points, labels, due date, sprint, or order are rejected by the backend. |

### 4.5 Sprints and board (SPR)

| ID | Requirement | Acceptance criteria |
| :--- | :--- | :--- |
| SPR-1 | **Create a sprint.** | Only the project owner (Group Owner) can create a sprint. "+ Create sprint" creates a planned sprint (name defaults to "Sprint N"; goal, start and end dates optional; end ≥ start). Planned sprints appear above the backlog as collapsible sections, each with its todos, todo count, and total points. |
| SPR-2 | **Edit / delete a planned sprint.** | Only the owner can edit a sprint's name, goal, and dates or delete a planned sprint. Deleting a planned sprint (with confirmation) moves its todos back to the backlog. Active and completed sprints cannot be deleted (hide or disable the action). Members can view sprint information only. |
| SPR-3 | **Start a sprint.** | Only the owner can start a sprint. "Start sprint" on a planned sprint opens a dialog with start date (default today) and end date (default +14 days). If another sprint is active, the button is disabled with an explanation (the server also returns 409). After starting, go to the board. Members see the sprint status but no start action. |
| SPR-4 | **Active sprint board.** | `/projects/:id/board` shows the active sprint: name, goal, dates, days remaining, and a progress bar (`donePoints / totalPoints` and `doneTodos / totalTodos`). Four columns: To Do, In Progress, In Review, Done, each with a count. Cards show key, title, type, priority, and points. Clicking a card opens todo details. Owners and members can view the board. |
| SPR-5 | **Move cards.** | Owners can move cards between columns and within a column (`POST /todos/:id/move` with `status` and `position`). Members can move cards **between status columns only**; they cannot reorder cards within a column or change sprint assignment. Use optimistic updates with rollback on error. Provide a non-drag status selector for accessibility. |
| SPR-6 | **Complete a sprint.** | Only the owner can complete a sprint. "Complete sprint" opens a dialog showing done and not-done counts and asks where unfinished todos go: **Backlog** (default) or any planned sprint. Optional checkbox "Generate AI summary" calls AI-4 after completion. After completing, show the sprint summary page. Members can view the completed sprint and its summary but cannot complete it. |
| SPR-7 | **Sprints history.** | `/projects/:id/sprints` lists all sprints (active, planned, completed) with name, dates, status badge, and points done/total. Owners and members can open sprint details and view stats (completed todos, points done, carried over, completion %), the list of todos, and the AI summary if there is one. Editing actions are owner-only. |

### 4.6 AI assistant (AI)

Keep the AI part **simple**. The backend does all the AI work and returns finished JSON. The frontend sends a request, shows a loading state, and renders the result. There is **no streaming**, and the AI **never changes data on its own**: the user always reviews and confirms.

| ID   | Requirement                 | Acceptance criteria                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| :--- | :-------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AI-1 | **Assistant panel + chat.** | An "Ask AI" button in the top bar opens a side panel (drawer) on every project page for owners and members. It contains a message list and text input for all users. Owners also see quick actions (**Create todos**, **Plan sprint**, **Summarize sprint**); members can ask project questions and view saved sprint summaries, but cannot run actions that create or modify project data. Sending a message calls `POST /projects/:id/ai/chat` with the **whole conversation** (the server stores nothing). Assistant replies render as **Markdown**. A "thinking…" indicator shows while waiting. Enter sends, Shift+Enter adds a new laine. The conversation is kept while the panel is closed and reset when switching project (or with a "New chat" button). |
| AI-2 | **Generate todos.**         | A dialog with a textarea ("Describe a feature…") and an optional count (1–10, default 5). "Generate" calls `POST /projects/:id/ai/generate-todos`. The result is a list of **draft** todos, each with a checkbox (all checked by default) and editable title, type, priority and points. Only the owner can use this feature and save results. "Add N to backlog" saves the checked ones with `POST /projects/:id/todos/bulk`, closes the dialog and shows them in the backlog. Members cannot create or save generated todos. Nothing is saved before the owner confirms.                                                                                                                            |
| AI-3 | **Plan sprint.**            | A dialog with **capacity** (story points, required, 1–200) and optional **focus**. "Suggest plan" calls `POST /projects/:id/ai/plan-sprint` and shows: the suggested goal (editable), the suggested backlog todos with checkboxes, the running total vs capacity, and the reasoning. Only the owner can create a sprint from the suggestion. "Create sprint with N todos" calls `POST /projects/:id/sprints` with `goal` and the checked `todoIds`. The new sprint appears as a planned sprint on the backlog page. Members may not save a sprint plan.                                                                                                                              |
| AI-4 | **Summarize sprint.**       | On the board and on a completed sprint's page, authorized users can view the saved Markdown summary. Only the owner can generate or regenerate it by calling `POST /sprints/:id/ai/summary`. Show the saved summary next time, with its generated time.                                                                                                                                                                                                                                                                                                              |
| AI-5 | **AI states.**              | All AI actions have: a loading state (buttons disabled, spinner/skeleton), an error state using the server message with a "Try again" button (502 `AI_ERROR`, 429 `RATE_LIMITED`), and a short disclaimer "AI can make mistakes. Review before saving." Call `GET /ai/status` once: when `mode` is `"mock"`, show a small "Mock AI" badge in the panel header so users know the answers are fake.                                                                                                                                                                                        |

### 4.7 Real-time online presence and live cursors (PRES)

This feature provides a Figma-like collaboration experience for shared projects (projects with more than one member). It shows who is currently viewing the project and displays each other user’s live cursor on the same collaborative board. Presence is informational: it does not change the Group Owner / Group Member permission model.

| ID | Requirement | Acceptance criteria |
| :--- | :--- | :--- |
| PRES-1 | **Show online project members.** | On every shared project page, show an online-members indicator in the project header (for example, a stack of member avatars with a count). Clicking or hovering opens a roster with each present member’s name, avatar/initials, and Online or Away state. Only members currently connected to this specific project are included; group members viewing another project in the same group are not shown. Owner-only projects do not show a shared-members indicator. |
| PRES-2 | **Show live cursors on the project board.** | When two or more authorized users are viewing the same project board/surface, show each other’s live cursor as a colored pointer with the user’s name label, similar to Figma. Do not render the current user’s own cursor as a remote cursor. Each user receives a stable, distinguishable color for the current project session. The cursor overlay must not intercept clicks, drag-and-drop, scrolling, or keyboard interaction (`pointer-events: none`). |
| PRES-3 | **Synchronize pointer movement in real time.** | Broadcast pointer positions over an authenticated WebSocket (or an existing equivalent real-time transport). Send positions relative to the collaborative content area, normalized to the range `0..1`, so clients can map them into their own viewport. Throttle/coalesce pointer updates to a maximum of approximately 20 updates per second; do not send a network message for every raw pointer event. Smoothly interpolate remote cursor movement without noticeable lag. |
| PRES-4 | **Scope cursors to the same surface.** | The project member roster is visible across project pages, but live cursors are rendered only when users are viewing the same collaborative surface (same project board and, where relevant, same sprint). Hide a remote cursor when its user changes to another project or surface, leaves the board, or moves the pointer outside the collaborative content area. A user opening the backlog must not appear to have a cursor on another user’s sprint board. |
| PRES-5 | **Handle online, away, and disconnected states.** | A connected member is Online while the project page is visible and active. Mark the member Away when the browser tab is hidden or the connection is inactive. Send periodic heartbeats; if the connection drops or heartbeats expire, remove the member from the live roster and remove their cursor. Reconnect automatically after a temporary network interruption and restore the presence state without requiring a page reload. |
| PRES-6 | **Respect group access and privacy.** | Authenticate the real-time connection and verify that the user is an active member of the project’s group before joining its presence channel. Broadcast presence and cursors only to authorized users in that same project. Do not expose email addresses or unrelated profile data in cursor events; display name, user id, and cursor color are sufficient. Removing/leaving a group or losing project access immediately terminates that user’s presence channel access. |
| PRES-7 | **Support touch devices and reduced motion.** | On touch-only devices, keep the online-members indicator and roster visible but do not display a simulated mouse cursor. Remote cursor movement must respect reduced-motion preferences where practical. The project board remains fully usable if real-time presence is unavailable. |
| PRES-8 | **Show real-time connection state and fallback.** | Show a subtle connection indicator such as “Live”, “Reconnecting…”, or “Offline”. If the real-time service fails, keep the rest of Kanbot functional, show a non-blocking warning, and retry the connection with backoff. Do not leave stale cursors visible after a failed connection. |

**Suggested real-time message contract (adapt to the existing backend transport):**

```text
Client -> server
presence:join      { projectId, surfaceId }
presence:heartbeat { projectId, surfaceId }
cursor:move        { projectId, surfaceId, x, y }
presence:leave     { projectId }

Server -> authorized project clients
presence:snapshot  { projectId, members[] }
presence:joined    { userId, displayName, cursorColor, state }
presence:updated   { userId, state }
presence:left      { userId }
cursor:moved       { userId, displayName, cursorColor, surfaceId, x, y }
```

The message names are a suggested contract, not a mandate to use a specific WebSocket library. The backend must validate project membership on connection and on project-channel subscription. Cursor coordinates and presence state must be held only in ephemeral connection/presence storage and must not be written to the `todos`, `sprints`, or project activity history. If the backend runs multiple instances, use a shared pub/sub or presence adapter so users connected to different instances can see each other.

### 4.8 Authorization and access control (ACL)


| ID | Requirement | Acceptance criteria |
| :--- | :--- | :--- |
| ACL-1 | **Verify group membership.** | Before returning a group or project resource, the backend verifies that the authenticated user is the Group Owner or an active Group Member. A user outside the group receives `403 Forbidden` (or `404` if the API intentionally hides resource existence). |
| ACL-2 | **Enforce owner permissions on the server.** | Group settings, member management, project changes, todo creation/edit/deletion, backlog reordering, sprint creation/edit/deletion/start/completion, and AI actions that save data are owner-only. The backend rejects unauthorized requests even if they are sent directly through Postman or a modified frontend. |
| ACL-3 | **Restrict member todo updates.** | A member can update only the todo `status`. The backend uses a dedicated status endpoint or strict field allow-list and rejects requests containing any other mutable field. |
| ACL-4 | **Protect group boundaries.** | A user cannot access a project's todos or sprints merely by guessing an ID. All nested resources must be authorized through their parent project and group. Removing or leaving a group revokes access immediately. |
| ACL-5 | **Keep owner-only projects private.** | A project with no members besides its owner remains accessible only to that owner. Adding a member shares that project through its group; membership in another project's group does not grant access. |

### Role and permission matrix

The following matrix is the source of truth for the frontend controls and backend authorization:

| Action | Group Owner | Group Member |
| :--- | :---: | :---: |
| View group, members, projects, backlog, todos, sprints, and summaries | Yes | Yes |
| View online members and live cursors in an accessible group project | Yes | Yes |
| Edit/delete group; add/remove members | Yes | No |
| Create/edit/delete projects in the group | Yes | No |
| Create/edit/delete todos | Yes | No |
| Change todo status | Yes | Yes |
| Change todo priority, type, points, labels, due date, or description | Yes | No |
| Reorder backlog or move todos between backlog and sprints | Yes | No |
| Create/edit/delete/start/complete sprints | Yes | No |
| Generate or save todos / sprint plans with AI | Yes | No |
| View saved AI sprint summaries | Yes | Yes |
| Generate or regenerate AI sprint summaries | Yes | No |

For an owner-only project, the project owner has the same permissions as a Group Owner. Group Members have access only to the project they were added to.

**Suggested API additions (confirm exact paths and response shapes with the backend):**

```http
GET    /groups
POST   /groups
GET    /groups/:groupId
PATCH  /groups/:groupId
DELETE /groups/:groupId
GET    /groups/:groupId/members
POST   /groups/:groupId/members
GET    /groups/:groupId/projects
DELETE /groups/:groupId/members/:userId
POST   /groups/:groupId/leave
PATCH  /todos/:todoId/status
```

The real-time presence feature uses the authenticated WebSocket/event contract described in PRES-1…PRES-8 (for example, a project-scoped presence channel). It is not a normal CRUD resource and cursor positions must not be persisted.

The existing project, todo, sprint, and AI endpoints must also enforce the permissions described above. Frontend button visibility is a usability rule, not a security boundary. The backend is the source of truth for authorization.

---

## 5. Screens

The wireframes in `design/wireframes` show each screen. They define content and layout only, not visual design. Every shared project page must show the online-members indicator in its project header; the active sprint board must additionally show the live-cursor overlay described in PRES.

| # | Screen | Route | Requirements |
| :-- | :-- | :-- | :-- |
| 00 | Navigation flow | n/a | AUTH-5 |
| 01 | Login | `/login` | AUTH-2 |
| 02 | Register | `/register` | AUTH-1 |
| 03 | Projects | `/projects` | PRJ-1…5 |
| 04 | Groups list | `/groups` | GRP-1, GRP-2 |
| 05 | Group overview | `/groups/:groupId` | GRP-3…9 |
| 06 | Backlog (with planned sprints) | `/projects/:projectId/backlog` | BL-1…8, SPR-1…3, PRES-1 (online roster) |
| 07 | Active sprint board | `/projects/:projectId/board` | SPR-4, SPR-5, PRES-1…8 (online roster and live cursor overlay) |
| 08 | Todo details | Modal on top of project pages | BL-3, BL-8 |
| 09 | AI assistant panel | Drawer on project pages | AI-1, AI-5 |
| 10 | AI: generate todos | Modal | AI-2 |
| 11 | AI: plan sprint | Modal | AI-3 |
| 12 | Sprints history + summary | `/projects/:projectId/sprints(/:sprintId)` | SPR-7, AI-4 |
| 13 | Complete sprint | Modal | SPR-6 |
| n/a | Not found / access denied | `*` or unauthorized route | Friendly error with a safe navigation link |

---

## 6. Non-functional requirements

| ID    | Area          | Requirement                                                                                                                                                                                                                       |
| :---- | :------------ | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NFR-1 | Stack         | React + TypeScript (strict) + Vite. No `any` without a comment explaining why. `npm run build` and `npm run lint` pass with no errors.                                                                                            |
| NFR-2 | States        | Every data view has **loading**, **empty** and **error** states. No blank screens, no unhandled promise errors in the console.                                                                                                    |
| NFR-3 | Feedback      | Every mutation gives feedback (toast/snackbar or inline). Destructive actions need confirmation.                                                                                                                                  |
| NFR-4 | Responsive    | Fully usable from 1024px to wide desktop. Usable on tablet (768px): the sidebar collapses, the board scrolls horizontally. Phone support is a bonus.                                                                              |
| NFR-5 | Accessibility | Semantic HTML, labelled form fields, visible focus, keyboard-usable dialogs (focus trap, Esc closes), colour is never the only signal (priority also has text or an icon), contrast AA. Drag and drop has a non-drag alternative. |
| NFR-6 | Performance   | No request waterfalls on page load that can be avoided. Lists are not re-fetched on every keystroke (debounce search ≥ 300ms). Optimistic updates for drag and drop.                                                              |
| NFR-7 | Security      | Only the JWT is stored client-side. Never log the token. Markdown from the AI is rendered without raw HTML. The backend enforces group membership and owner/member permissions on every protected endpoint; never rely only on hiding frontend controls.                                                                                                                       |
| NFR-8 | Code quality  | Clear folder structure (see plan §3), an API layer separate from components, typed with the provided `api.ts`, no copy-pasted fetch calls in components. Small meaningful commits.                                                |
| NFR-9 | Language      | English only. All UI text in English. Dates shown in a readable format (e.g. "Oct 20 – Nov 2"). |
| NFR-10 | Real-time      | Presence and cursor updates use an authenticated real-time connection. Cursor messages are throttled/coalesced, ephemeral, and scoped to one project/surface. The application remains usable when the real-time service disconnects. |
| NFR-11 | Presence privacy | Only authorized members of the same project receive presence data. Do not persist cursor coordinates or expose email addresses through presence events. Remove stale presence after disconnect or heartbeat expiry. |

---

## 7. Out of scope (v1.2)

Todo assignees · comments · custom columns or workflows · sub-tasks and epics · file attachments · email invitations and email notifications · ownership transfer · password reset and social login · real-time synchronization of all project data/edits between clients (this version synchronizes presence and cursors only) · AI that edits data without confirmation · AI streaming · charts beyond the progress bar and stat tiles · multi-language / RTL. Backend changes for groups, memberships, authorization, and real-time project presence are in scope for this version.

---

## 8. Deliverables

1. A `client/` folder inside `kanbot/` with the React app.
2. `client/README.md`: how to run it, the UI library and design choices you made **and why**, the requirements you completed, known issues.
3. A short demo (video or live) covering: register → create a project → add a second registered user as a member → show owner and member permissions using two accounts → generate todos with AI → plan and start a sprint as owner → update todo status as member → open the same project board in two accounts and verify online avatars and live cursors → complete sprint as owner → view AI summary as a member.

### 8.1 How it will be evaluated

| Area                                                     | Weight |
| :------------------------------------------------------- | :----- |
| Functional requirements work as described (AC)           | 40%    |
| AI features (AI-1…AI-5) including loading/error states   | 15%    |
| UI/UX quality and consistency of **your** design choices | 15%    |
| Code quality, structure, typing                          | 15%    |
| States, accessibility, responsiveness (NFR)              | 10%    |
| README + demo                                            | 5%     |

---

## 9. These are the base requirements: go further

**This document is the base.** Everything above is the minimum for a complete project. You are free to **add any enhancements you want**, as long as the base requirements keep working. Document each enhancement in your README. Enhancements that need backend changes are fine to fake on the frontend (e.g. `localStorage`) as long as you explain it.

For this v1.2 update, document Groups, the owner/member permission matrix, backend endpoints, the real-time presence transport and message contract, cursor throttling, access controls, and known limitations in `client/README.md`. The backend must support groups, enforce authorization, and authenticate project presence connections; frontend-only permission hiding is not an acceptable implementation.

Some ideas, from small to large:

**UX and polish**

- Dark mode with a theme toggle (remember the choice).
- Keyboard shortcuts: `c` create todo, `/` focus search, `?` shortcut help, `g b` go to board.
- A command palette (Ctrl/Cmd + K) to jump to projects, todos and actions.
- Undo toast after delete or move ("Todo deleted · Undo").
- Animations for drag and drop, dialogs and the progress bar.
- Inline editing of title and points directly on cards and rows.
- Mobile layout: bottom navigation, board as swipeable columns.

**Productivity**

- Group workspace switcher with member avatars and role badges.
- Group overview showing projects, members, and recent sprint activity.
- Figma-like project presence: online member avatars and colored live cursors with name labels on the active sprint board.

- Due-date indicators (overdue in red, due today) and a "My week" view.
- Label management with colours, and filter by label.
- Bulk actions: select several todos → move to sprint / change priority / delete.
- Burndown chart for the active sprint (computed from `completedAt`).
- Velocity chart across completed sprints (from `completedStats`).
- Export the backlog or a sprint summary to Markdown or CSV.
- Sprint templates (default length, default capacity).

**AI**

- "Improve this todo" button in the details view: send the todo to the chat and ask for a better title, description and acceptance criteria.
- "Estimate" button: ask the chat to suggest story points for unestimated todos.
- Suggested prompts in the chat panel depending on the page (backlog vs board).
- Save chat history per project in `localStorage`.
- A daily stand-up helper: "What did I do yesterday, what's next, any blockers?" generated from recent `completedAt` dates.
- Typewriter effect when showing AI answers (simulated streaming).

**Engineering**

- Unit tests (Vitest + Testing Library) for the API client, auth guard and key components.
- End-to-end tests (Playwright) for the main flow.
- Error boundary with a friendly crash screen.
- Storybook for your component library.
- PWA: installable, with an offline banner.
- Deploy the frontend (Vercel / Netlify) and the backend (Render / Railway).