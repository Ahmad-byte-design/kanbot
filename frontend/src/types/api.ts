import { lt } from '../i18n';

/**
 * Kanbot API contract.
 *
 * This file is the single source of truth for every request and response
 * shape. Copy it verbatim into the frontend (client/src/types/api.ts).
 *
 * Conventions
 * - Base URL: http://localhost:4000/api
 * - Auth: `Authorization: Bearer <token>` on every route except /health, /auth/register, /auth/login
 * - Dates: ISO 8601 strings. Date-only fields (startDate, endDate, dueDate) are "YYYY-MM-DD".
 * - Errors: every non-2xx response has the body `ApiErrorBody`.
 */

// ───────────────────────────── Errors ─────────────────────────────

export type ErrorCode =
  | 'VALIDATION_ERROR' // 400 — body/query failed validation; see `details`
  | 'UNAUTHORIZED' // 401 — missing/expired token, or wrong email/password on login
  | 'FORBIDDEN' // 403 — authenticated but not allowed (e.g. a member trying an owner action)
  | 'NOT_FOUND' // 404 — resource does not exist or belongs to another user
  | 'CONFLICT' // 409 — e.g. email already used, a sprint is already active
  | 'RATE_LIMITED' // 429 — too many requests (auth and AI routes)
  | 'AI_ERROR' // 502 — the AI provider failed or returned something unusable
  | 'INTERNAL_ERROR'; // 500

export interface ApiErrorBody {
  error: {
    code: ErrorCode;
    message: string; // human readable, safe to show in the UI
    details?: { path: string; message: string }[]; // only for VALIDATION_ERROR; `path` is the field name
  };
}

// ───────────────────────────── Health ─────────────────────────────

export interface HealthResponse {
  status: 'ok';
  version: string;
  time: string;
}

// ───────────────────────────── Auth ─────────────────────────────

export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface RegisterRequest {
  name: string; // 1–80 chars
  email: string;
  password: string; // 8–200 chars
}

export interface LoginRequest {
  email: string;
  password: string;
}

/** Returned by POST /auth/register (201) and POST /auth/login (200). */
export interface AuthResponse {
  token: string; // JWT, valid for 7 days by default
  user: User;
}

/** GET /auth/me */
export interface MeResponse {
  user: User;
}

// ───────────────────────────── Groups ─────────────────────────────

export type GroupRole = 'owner' | 'member';

/**
 * A shared workspace. `role` and the counters are relative to the signed-in
 * user, so the same group looks different to its owner and to a member.
 */
export interface Group {
  id: string;
  name: string;
  description: string;
  ownerId: string;
  ownerName: string;
  /** The signed-in user's role in this group. */
  role: GroupRole;
  memberCount: number; // includes the owner
  projectCount: number;
  /** True for the private backing group of one project. */
  auto?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GroupMember {
  userId: string;
  name: string;
  email: string;
  role: GroupRole;
  addedAt: string;
}

export interface CreateGroupRequest {
  name: string; // 1–80 chars
  description?: string; // ≤ 500 chars
}

/** PATCH /groups/:groupId — owner only. */
export type UpdateGroupRequest = Partial<CreateGroupRequest>;

/** POST /groups/:groupId/members — owner only. Adds an existing user by email. */
export interface AddGroupMemberRequest {
  email: string;
}

export interface GroupListResponse {
  groups: Group[];
}

export interface GroupResponse {
  group: Group;
}

export interface GroupMemberListResponse {
  members: GroupMember[]; // owner first, then members by date added
}

export interface GroupMemberResponse {
  member: GroupMember;
}

/** POST /projects/:projectId/members — owner only. Adds an existing user by email. */
export interface AddProjectMemberRequest {
  email: string;
}

export interface ProjectMemberListResponse {
  members: GroupMember[];
}

export interface ProjectMemberResponse {
  member: GroupMember;
}

export interface GroupProjectsResponse {
  projects: ProjectWithStats[];
}

// ───────────────────────────── Projects ─────────────────────────────

/** The board columns a new project starts with. */
export const DEFAULT_PROJECT_STATUSES: ProjectStatus[] = [
  { id: 'todo', get name() { return lt('To do'); }, color: 'slate', done: false, order: 0 },
  { id: 'in_progress', get name() { return lt('In progress'); }, color: 'blue', done: false, order: 1 },
  { id: 'in_review', get name() { return lt('In review'); }, color: 'violet', done: false, order: 2 },
  { id: 'done', get name() { return lt('Done'); }, color: 'green', done: true, order: 3 },
];

export const STATUS_COLORS = [
  'slate',
  'blue',
  'violet',
  'green',
  'amber',
  'rose',
  'teal',
  'indigo',
] as const;

export type StatusColor = (typeof STATUS_COLORS)[number];

/** One configurable board column, owned by a project. */
export interface ProjectStatus {
  /** Stable slug used by todos, e.g. "in_progress" or "testing". */
  id: string;
  name: string;
  color: StatusColor;
  /** Done statuses count toward progress and set `completedAt`. */
  done: boolean;
  order: number;
}

/** A project background shipped with the server, e.g. `/api/assets/bg-1.jpg`. */
export interface ProjectBackground {
  id: string;
  url: string;
  name: string;
}

/** The selectable project icons (rendered by the frontend). */
export type ProjectIcon =
  | 'layers'
  | 'rocket'
  | 'target'
  | 'palette'
  | 'code'
  | 'book'
  | 'bug'
  | 'briefcase'
  | 'sparkles'
  | 'box';

export const PROJECT_ICONS: ProjectIcon[] = [
  'layers',
  'rocket',
  'target',
  'palette',
  'code',
  'book',
  'bug',
  'briefcase',
  'sparkles',
  'box',
];

export interface Project {
  id: string;
  name: string;
  /** 2–6 uppercase letters, used to build todo keys, e.g. "KAN" → "KAN-12". */
  key: string;
  description: string;
  /**
   * Background image file id, e.g. "bg-1", or null for no image.
   * Optional in the client only so older fixtures stay valid; the API always
   * sends it. Normalise with `projectBackground()` / `normalizeStatuses()`.
   */
  background?: string | null;
  /** Icon key, see PROJECT_ICONS. Optional client-side, see `projectIcon()`. */
  icon?: ProjectIcon;
  /** Ordered board columns for this project (defaulted client-side). */
  statuses?: ProjectStatus[];
  /** The group that owns this project, or null for a personal project. */
  groupId?: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Project list items and GET /projects/:id include these counters. */
export interface ProjectWithStats extends Project {
  stats: {
    backlogCount: number; // todos not in any sprint
    totalTodos: number;
    activeSprint: { id: string; name: string } | null;
  };
  /**
   * Group summary when the project belongs to a group, else null. Optional in
   * the client only so older fixtures stay valid; normalise with
   * `projectGroup()` / `projectAccess()`.
   */
  group?: { id: string; name: string; memberCount?: number } | null;
  /**
   * The signed-in user's effective role on this project. Personal project
   * owners and group owners are `owner`; group members are `member`.
   */
  access?: 'owner' | 'member';
}

export interface CreateProjectRequest {
  name: string; // 1–80 chars
  key?: string; // 2–6 letters; generated from the name when omitted
  description?: string; // ≤ 500 chars
  /** Background image id from `ProjectBackground`, or null for no image. */
  background?: string | null;
  /** Icon key, see PROJECT_ICONS. */
  icon?: ProjectIcon;
  /**
   * Create the project inside a group. Only that group's owner may do this;
   * omit or null to create a personal project.
   */
  groupId?: string | null;
}

export type UpdateProjectRequest = Partial<CreateProjectRequest>;

/** POST /projects/:projectId/statuses */
export interface CreateProjectStatusRequest {
  name: string; // 1–40 chars
  color?: StatusColor; // default "slate"
  done?: boolean; // default false
  order?: number; // appended when omitted
}

/** PATCH /projects/:projectId/statuses/:statusId */
export type UpdateProjectStatusRequest = Partial<CreateProjectStatusRequest>;

// ───────────────────────────── Todos ─────────────────────────────

/** The default status slugs; projects may add or rename their own. */
export const TODO_STATUSES = ['todo', 'in_progress', 'in_review', 'done'] as const;
/** A status id owned by the project (`project.statuses`). */
export type TodoStatus = string;

export const TODO_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
export type TodoPriority = (typeof TODO_PRIORITIES)[number];

export const TODO_TYPES = ['task', 'story', 'bug', 'epic', 'enhancement'] as const;
export type TodoType = (typeof TODO_TYPES)[number];

/** One checklist item inside a todo. Ids are assigned by the server. */
export interface TodoSubtask {
  id: string;
  title: string;
  done: boolean;
}

/** The writable shape of a subtask; the server assigns ids. */
export interface TodoSubtaskInput {
  title: string;
  done?: boolean;
}

/** Allowed story point values (Fibonacci). `null` = not estimated. */
export const STORY_POINTS = [1, 2, 3, 5, 8, 13] as const;
export type StoryPoints = (typeof STORY_POINTS)[number];

export interface Todo {
  id: string;
  projectId: string;
  /** null = the todo is in the backlog. */
  sprintId: string | null;
  /** Human-friendly key, e.g. "KAN-12". Never changes. */
  key: string;
  title: string;
  description: string;
  type: TodoType;
  status: TodoStatus;
  priority: TodoPriority;
  storyPoints: StoryPoints | null;
  labels: string[];
  /**
   * A lightweight checklist. Optional in the client only so older fixtures stay
   * valid; the API always sends an array. Normalise with `todoSubtasks()`.
   */
  subtasks?: TodoSubtask[];
  dueDate: string | null; // YYYY-MM-DD
  /**
   * Position inside its list (0-based). A "list" is the backlog, or one status
   * column of one sprint. Lists returned by the API are already sorted by it.
   */
  order: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null; // set when status becomes "done"
}

export interface CreateTodoRequest {
  title: string; // 1–200 chars
  description?: string; // ≤ 5000 chars
  type?: TodoType; // default "task"
  status?: TodoStatus; // default "todo"
  priority?: TodoPriority; // default "medium"
  storyPoints?: StoryPoints | null;
  labels?: string[]; // ≤ 10 labels, each ≤ 30 chars
  subtasks?: TodoSubtaskInput[]; // ≤ 50 items, each title ≤ 200 chars
  dueDate?: string | null;
  sprintId?: string | null; // default null (backlog)
}

/** POST /projects/:projectId/todos/bulk — e.g. saving AI-generated drafts. */
export interface BulkCreateTodosRequest {
  todos: CreateTodoRequest[]; // 1–50 items
}

export interface BulkCreateTodosResponse {
  todos: Todo[];
}

/** PATCH /todos/:id — every field optional. Use the move endpoint to reorder. */
export type UpdateTodoRequest = Partial<CreateTodoRequest>;

/**
 * PATCH /todos/:id/status — the only write a Group Member may perform.
 * The body is strict: any other field is rejected with a validation error.
 */
export interface UpdateTodoStatusRequest {
  status: TodoStatus;
}

/**
 * POST /todos/:id/move — drag and drop.
 * Moves a todo to another column and/or sprint/backlog, at `position` in the
 * target list (0 = top). Omitted fields keep their current value.
 */
export interface MoveTodoRequest {
  sprintId?: string | null; // null = backlog
  status?: TodoStatus;
  position: number; // clamped to the list length
}

export interface TodoListResponse {
  todos: Todo[];
}

/** Query params for GET /projects/:projectId/todos */
export interface TodoListQuery {
  /** "backlog" = only todos without a sprint, or a sprint id. Omit for all todos. */
  sprintId?: 'backlog' | string;
  status?: TodoStatus;
  priority?: TodoPriority;
  type?: TodoType;
  search?: string; // case-insensitive match on key, title, description, labels
}

/** What kind of link GET /todos/:id/analysis returns. */
export type TodoResourceKind = 'article' | 'docs' | 'repo' | 'video' | 'search';

/** One learning resource attached to a todo analysis. */
export interface TodoResource {
  title: string;
  url: string;
  /** Human-readable site name, e.g. "dev.to", "MDN" or "GitHub". */
  source: string;
  kind: TodoResourceKind;
  /** One sentence on why this link helps with the todo. */
  description: string;
}

/**
 * GET /todos/:todoId/analysis — learning resources for a todo's topic.
 * Generated from a curated catalog; no external request is made.
 */
export interface TodoAnalysisResponse {
  todoId: string;
  todoKey: string;
  title: string;
  /**
   * The goal of the sprint this todo belongs to, when it has one. Optional in
   * the client only so older fixtures stay valid.
   */
  sprintGoal?: string;
  /** One-line explanation, safe to show in the UI. */
  summary: string;
  /** Matched concept labels, e.g. ["authentication and JWT", "web security"]. */
  topics: string[];
  /** Curated articles, docs and repos, best match first. */
  resources: TodoResource[];
  /** Ready-made site searches for finding more about this exact todo. */
  searchLinks: TodoResource[];
}

// ───────────────────────────── Sprints ─────────────────────────────

export type SprintStatus = 'planned' | 'active' | 'completed';

export interface SprintStats {
  totalTodos: number;
  doneTodos: number;
  totalPoints: number; // sum of storyPoints (null counts as 0)
  donePoints: number;
  byStatus: Record<TodoStatus, number>;
}

export interface SprintSummary {
  content: string; // Markdown
  source: AiSource;
  generatedAt: string;
}

export interface Sprint {
  id: string;
  projectId: string;
  name: string; // e.g. "Sprint 3"
  goal: string;
  startDate: string | null; // YYYY-MM-DD
  endDate: string | null; // YYYY-MM-DD
  status: SprintStatus;
  startedAt: string | null;
  completedAt: string | null;
  /** Filled when the sprint is completed (snapshot of the final numbers). */
  completedStats: (SprintStats & { carriedOver: number }) | null;
  summary: SprintSummary | null;
  /** Live numbers, computed from the todos currently in this sprint. */
  stats: SprintStats;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSprintRequest {
  name?: string; // default "Sprint <n>"
  goal?: string; // ≤ 300 chars
  startDate?: string | null;
  endDate?: string | null; // must be ≥ startDate
  /** Backlog todos to move into the new sprint (e.g. from an AI plan). */
  todoIds?: string[];
}

export type UpdateSprintRequest = Omit<CreateSprintRequest, 'todoIds'>;

/** POST /sprints/:id/start — only for "planned" sprints, and only one active sprint per project. */
export interface StartSprintRequest {
  startDate?: string; // default today
  endDate?: string; // default startDate + 14 days
}

/** POST /sprints/:id/complete — only for the "active" sprint. */
export interface CompleteSprintRequest {
  /** Where unfinished (not "done") todos go: the backlog, or a planned sprint's id. */
  moveUnfinishedTo: 'backlog' | string;
}

export interface SprintListResponse {
  sprints: Sprint[]; // active first, then planned (oldest first), then completed (newest first)
}

/** GET /sprints/:id/todos — the board. Sorted by status column, then `order`. */
export interface SprintBoardResponse {
  sprint: Sprint;
  columns: Record<TodoStatus, Todo[]>;
}

// ───────────────────────────── AI assistant ─────────────────────────────

/** "mock" = built-in rule-based fake (no API key configured); "ai" = a real LLM. */
export type AiSource = 'mock' | 'ai';

/** GET /ai/status */
export interface AiStatusResponse {
  mode: AiSource;
  model: string | null;
}

/** A suggested todo that is NOT saved yet. Save with POST /projects/:id/todos/bulk. */
export interface DraftTodo {
  title: string;
  description: string;
  type: TodoType;
  priority: TodoPriority;
  storyPoints: StoryPoints | null;
}

/** POST /projects/:projectId/ai/generate-todos */
export interface GenerateTodosRequest {
  prompt: string; // 3–2000 chars, e.g. "User profile page with avatar upload"
}

export interface GenerateTodosResponse {
  todos: DraftTodo[];
  source: AiSource;
}

/** POST /todos/:todoId/ai/improve — a rewritten todo, not saved until the user updates it. */
export interface ImproveTodoResponse {
  suggestion: DraftTodo;
  reasoning: string; // short explanation, plain text
  source: AiSource;
}

/** POST /projects/:projectId/ai/plan-sprint — suggests which backlog todos to pull into the next sprint. */
export interface PlanSprintRequest {
  capacity: number; // story points the user can do, 1–200
  focus?: string; // optional goal / theme, ≤ 300 chars
}

export interface PlanSprintResponse {
  goal: string; // suggested sprint goal
  todoIds: string[]; // backlog todo ids, in suggested order
  totalPoints: number;
  reasoning: string; // short explanation, plain text
  source: AiSource;
}

/** POST /sprints/:sprintId/ai/summary — works for active and completed sprints. Saves to `sprint.summary`. */
export interface SprintSummaryResponse {
  sprint: Sprint;
  summary: SprintSummary;
}

/** POST /projects/:projectId/ai/chat — stateless: send the whole conversation every time. */
export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string; // ≤ 4000 chars
}

export interface ChatRequest {
  messages: ChatMessage[]; // 1–30 messages, must end with a "user" message
}

export interface ChatResponse {
  message: ChatMessage; // role is always "assistant", content is Markdown
  source: AiSource;
}

// ───────────────────────────── Real-time presence ─────────────────────────────

/**
 * Ephemeral presence over an authenticated WebSocket.
 *
 * Transport: `ws(s)://<api-host>/api/presence?token=<jwt>`. The socket is
 * project-scoped: the client joins one project at a time and may change its
 * surface (for example `board:<sprintId>`) without reconnecting.
 *
 * Cursor coordinates are normalized to `0..1` relative to the collaborative
 * content area. They are never persisted.
 */
export type PresenceState = 'online' | 'away';

/** The public view of a present member. Emails are never included. */
export interface PresenceMember {
  userId: string;
  displayName: string;
  /** Stable, distinguishable colour for this project session, e.g. "#2563eb". */
  cursorColor: string;
  state: PresenceState;
}

export type PresenceClientMessage =
  | { type: 'presence:join'; projectId: string; surfaceId: string }
  | { type: 'presence:heartbeat'; projectId: string; surfaceId: string; state?: PresenceState }
  | { type: 'cursor:move'; projectId: string; surfaceId: string; x: number; y: number }
  | { type: 'cursor:leave'; projectId: string; surfaceId: string }
  | { type: 'presence:leave'; projectId: string };

export type PresenceServerMessage =
  | { type: 'presence:snapshot'; projectId: string; members: PresenceMember[] }
  | { type: 'presence:joined'; projectId: string; member: PresenceMember }
  | { type: 'presence:updated'; projectId: string; userId: string; state: PresenceState }
  | { type: 'presence:left'; projectId: string; userId: string }
  | {
      type: 'cursor:moved';
      projectId: string;
      userId: string;
      displayName: string;
      cursorColor: string;
      surfaceId: string;
      x: number;
      y: number;
    }
  | { type: 'cursor:left'; projectId: string; userId: string; surfaceId: string }
  | { type: 'presence:error'; code: 'FORBIDDEN' | 'NOT_FOUND' | 'VALIDATION_ERROR'; message: string };
