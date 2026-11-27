/**
 * Resets the database with two accounts and two projects shared by both.
 *   npm run seed
 *
 * Accounts:
 *   demo@kanbot.dev / password123 (owner)
 *   maya@kanbot.dev / password123 (member)
 *
 * Both projects live in the same "Kanbot Team" group, so both accounts see
 * both projects. Each project has sprints (active, planned and history) plus
 * a backlog with todos ready to plan.
 */
import { randomUUID } from 'node:crypto';
import {
  db,
  type Data,
  type GroupMembershipRecord,
  type GroupRecord,
  type ProjectRecord,
  type SprintRecord,
  type TodoRecord,
} from '../db/store.js';
import { hashPassword } from '../lib/password.js';
import { addDays, today } from '../services/board.service.js';
import { DEFAULT_PROJECT_STATUSES } from '../types/api.js';
import type { StoryPoints, TodoPriority, TodoStatus, TodoType } from '../types/api.js';

const iso = (date: string) => `${date}T09:00:00.000Z`;
const t0 = today();

const owner = {
  id: randomUUID(),
  name: 'Demo Student',
  email: 'demo@kanbot.dev',
  passwordHash: await hashPassword('password123'),
  createdAt: iso(addDays(t0, -30)),
};

const teammate = {
  id: randomUUID(),
  name: 'Maya Chen',
  email: 'maya@kanbot.dev',
  passwordHash: await hashPassword('password123'),
  createdAt: iso(addDays(t0, -20)),
};

const teamGroup: GroupRecord = {
  id: randomUUID(),
  name: 'Kanbot Team',
  description: 'A shared workspace where both accounts collaborate on both projects.',
  ownerId: owner.id,
  createdAt: iso(addDays(t0, -18)),
  updatedAt: iso(t0),
};

const teamMembership: GroupMembershipRecord = {
  groupId: teamGroup.id,
  userId: teammate.id,
  role: 'member',
  addedAt: iso(addDays(t0, -17)),
};

/** Both projects point at the same shared group, so both accounts can see both. */
function makeProject(
  name: string,
  key: string,
  description: string,
  background: string,
  icon: ProjectRecord['icon'],
  nextSprintNumber: number,
): ProjectRecord {
  return {
    id: randomUUID(),
    userId: owner.id,
    groupId: teamGroup.id,
    name,
    key,
    description,
    background,
    icon,
    statuses: DEFAULT_PROJECT_STATUSES.map((status) => ({ ...status })),
    nextTodoNumber: 1,
    nextSprintNumber,
    createdAt: iso(addDays(t0, -24)),
    updatedAt: iso(t0),
  };
}

const webProject = makeProject(
  'Kanbot Web App',
  'KAN',
  'The shared Kanbot web app: backlog, sprint board and the AI assistant.',
  'bg-6',
  'rocket',
  4,
);

const mobileProject = makeProject(
  'Kanbot Mobile',
  'MOB',
  'The shared mobile companion app for planning work on the go.',
  'bg-2',
  'box',
  3,
);

function sprintFor(
  projectId: string,
  values: Partial<SprintRecord> & Pick<SprintRecord, 'name' | 'status'>,
): SprintRecord {
  return {
    id: randomUUID(),
    projectId,
    goal: '',
    startDate: null,
    endDate: null,
    startedAt: null,
    completedAt: null,
    completedStats: null,
    summary: null,
    createdAt: iso(addDays(t0, -22)),
    updatedAt: iso(t0),
    ...values,
  };
}

const webSprint1 = sprintFor(webProject.id, {
  name: 'Sprint 1',
  status: 'completed',
  goal: 'Ship the shared project shell and authentication',
  startDate: addDays(t0, -21),
  endDate: addDays(t0, -8),
  startedAt: iso(addDays(t0, -21)),
  completedAt: iso(addDays(t0, -8)),
  completedStats: {
    totalTodos: 4,
    doneTodos: 4,
    totalPoints: 13,
    donePoints: 13,
    byStatus: { todo: 0, in_progress: 0, in_review: 0, done: 4 },
    carriedOver: 0,
  },
});

const webSprint2 = sprintFor(webProject.id, {
  name: 'Sprint 2',
  status: 'active',
  goal: 'A collaborative backlog and sprint board',
  startDate: addDays(t0, -6),
  endDate: addDays(t0, 8),
  startedAt: iso(addDays(t0, -6)),
});

const webSprint3 = sprintFor(webProject.id, {
  name: 'Sprint 3',
  status: 'planned',
  goal: 'AI planning and sprint summaries',
});

const mobileSprint1 = sprintFor(mobileProject.id, {
  name: 'Sprint 1',
  status: 'active',
  goal: 'A usable mobile shell with authentication',
  startDate: addDays(t0, -4),
  endDate: addDays(t0, 10),
  startedAt: iso(addDays(t0, -4)),
});

const mobileSprint2 = sprintFor(mobileProject.id, {
  name: 'Sprint 2',
  status: 'planned',
  goal: 'Gestures and AI chat on mobile',
});

type Seed = [
  title: string,
  type: TodoType,
  priority: TodoPriority,
  points: StoryPoints | null,
  status: TodoStatus,
  labels?: string[],
];

const todos: TodoRecord[] = [];

function add(project: ProjectRecord, sprintId: string | null, items: Seed[]) {
  const orders = new Map<string, number>();
  for (const [title, type, priority, storyPoints, status, labels = []] of items) {
    const list = sprintId === null ? 'backlog' : status;
    const order = orders.get(list) ?? 0;
    orders.set(list, order + 1);
    const created = iso(addDays(t0, -20 + (todos.length % 15)));
    todos.push({
      id: randomUUID(),
      projectId: project.id,
      sprintId,
      key: `${project.key}-${project.nextTodoNumber++}`,
      title,
      description: `${title}. Done when it works, handles loading and error states, and is reviewed.`,
      type,
      status,
      priority,
      storyPoints,
      labels,
      subtasks: [],
      dueDate: null,
      order,
      createdAt: created,
      updatedAt: created,
      completedAt: status === 'done' ? iso(addDays(t0, -3)) : null,
    });
  }
}

// ── Kanbot Web App ────────────────────────────────────────────────────────────

add(webProject, webSprint1.id, [
  ['Set up the design system', 'story', 'high', 3, 'done', ['design']],
  ['Build the app shell', 'task', 'high', 2, 'done', ['frontend']],
  ['Add authentication', 'story', 'urgent', 5, 'done', ['auth']],
  ['Add the project list page', 'story', 'high', 3, 'done'],
]);

add(webProject, webSprint2.id, [
  ['Backlog with create and edit', 'story', 'high', 5, 'in_progress', ['backlog']],
  ['Sprint board drag and drop', 'story', 'high', 8, 'in_progress', ['board']],
  ['Realtime collaboration roster', 'story', 'medium', 3, 'in_review', ['presence']],
  ['AI assistant panel', 'story', 'high', 5, 'todo', ['ai']],
  ['Fix board count after delete', 'bug', 'urgent', 1, 'testing', ['board']],
  ['Empty states for every page', 'task', 'low', 2, 'todo'],
]);

add(webProject, webSprint3.id, [
  ['Plan a sprint with AI', 'story', 'high', 5, 'todo', ['ai']],
  ['Generate sprint summaries', 'story', 'medium', 3, 'todo', ['ai']],
  ['Keyboard shortcuts', 'task', 'low', 2, 'todo'],
]);

add(webProject, null, [
  ['Search and filter the backlog', 'task', 'medium', 3, 'todo', ['backlog']],
  ['Notifications centre', 'story', 'medium', 5, 'todo'],
  ['Mobile navigation', 'story', 'high', 5, 'todo'],
  ['Dark mode polish', 'task', 'low', 2, 'todo', ['design']],
  ['Login button stays disabled after an error', 'bug', 'high', 1, 'todo', ['auth']],
  ['Export project data', 'task', 'low', 2, 'todo'],
]);

// ── Kanbot Mobile ─────────────────────────────────────────────────────────────

add(mobileProject, mobileSprint1.id, [
  ['Mobile app shell', 'story', 'high', 3, 'done'],
  ['Authentication screens', 'story', 'high', 5, 'in_progress', ['auth']],
  ['Offline cache', 'story', 'high', 5, 'todo'],
  ['Push notification spike', 'task', 'medium', 3, 'in_review'],
  ['Fix iOS safe area', 'bug', 'urgent', 1, 'testing'],
]);

add(mobileProject, mobileSprint2.id, [
  ['Sprint board gestures', 'story', 'high', 8, 'todo', ['board']],
  ['AI chat on mobile', 'story', 'high', 5, 'todo', ['ai']],
  ['Biometric login', 'story', 'medium', 3, 'todo', ['auth']],
]);

add(mobileProject, null, [
  ['Tablet layouts', 'story', 'medium', 5, 'todo'],
  ['Deep links into a project', 'task', 'medium', 3, 'todo'],
  ['Crash reporting', 'task', 'low', 2, 'todo'],
  ['App store screenshots', 'task', 'low', 2, 'todo', ['design']],
]);

const data: Data = {
  users: [owner, teammate],
  groups: [teamGroup],
  memberships: [teamMembership],
  projects: [webProject, mobileProject],
  sprints: [webSprint1, webSprint2, webSprint3, mobileSprint1, mobileSprint2],
  todos,
};

db.reset(data);
await db.flush();

console.log(
  `Seeded ${todos.length} todos, ${data.sprints.length} sprints, ${data.projects.length} shared projects, 2 accounts.`,
);
console.log('Both accounts see both projects:');
console.log('  demo@kanbot.dev / password123 (owner)');
console.log('  maya@kanbot.dev / password123 (member)');
