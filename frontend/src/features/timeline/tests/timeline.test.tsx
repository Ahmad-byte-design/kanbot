import type { AxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import App from '../../../App';
import { mockApi } from '../../../test/api-mock';
import { useAuthStore } from '../../auth/store/auth.store';
import { addDaysIso, todayIso } from '../../sprints/lib/sprint-meta';
import type { ProjectWithStats, Sprint, SprintStats, Todo } from '../../../types/api';
import { formatTimelineTick } from '../lib/timeline';

const demoUser = {
  id: 'user-1',
  name: 'Demo Student',
  email: 'demo@kanbot.dev',
  createdAt: '2026-10-02T09:00:00.000Z',
};

const today = todayIso();

const project: ProjectWithStats = {
  id: 'p-1',
  name: 'Mobile App Redesign',
  key: 'KAN',
  description: 'A calmer way to plan the next release.',
  createdAt: '2026-10-01T10:00:00.000Z',
  updatedAt: '2026-10-02T10:00:00.000Z',
  stats: { backlogCount: 1, totalTodos: 6, activeSprint: { id: 's-active', name: 'Sprint 4' } },
};

const EMPTY_BY_STATUS = {
  todo: 0,
  in_progress: 0,
  in_review: 0,
  done: 0,
};

function statsFor(todos: Todo[]): SprintStats {
  const byStatus = { ...EMPTY_BY_STATUS };
  let totalPoints = 0;
  let donePoints = 0;

  for (const todo of todos) {
    byStatus[todo.status as keyof typeof byStatus] += 1;
    totalPoints += todo.storyPoints ?? 0;
    if (todo.status === 'done') donePoints += todo.storyPoints ?? 0;
  }

  return {
    totalTodos: todos.length,
    doneTodos: byStatus.done,
    totalPoints,
    donePoints,
    byStatus,
  };
}

function makeSprint(overrides: Partial<Sprint> = {}): Sprint {
  return {
    id: 's-1',
    projectId: 'p-1',
    name: 'Sprint 1',
    goal: '',
    startDate: null,
    endDate: null,
    status: 'planned',
    startedAt: null,
    completedAt: null,
    completedStats: null,
    summary: null,
    stats: statsFor([]),
    createdAt: '2026-10-02T10:00:00.000Z',
    updatedAt: '2026-10-02T10:00:00.000Z',
    ...overrides,
  };
}

function makeTodo(overrides: Partial<Todo> = {}): Todo {
  return {
    id: 't-1',
    projectId: 'p-1',
    sprintId: null,
    key: 'KAN-1',
    title: 'First todo',
    description: '',
    type: 'task',
    status: 'todo',
    priority: 'medium',
    storyPoints: null,
    labels: [],
    dueDate: null,
    order: 0,
    createdAt: '2026-10-02T10:00:00.000Z',
    updatedAt: '2026-10-02T10:00:00.000Z',
    completedAt: null,
    ...overrides,
  };
}

function seedTodos(): Todo[] {
  return [
    makeTodo({
      id: 't-1',
      key: 'KAN-1',
      title: 'Sketch the sprint board',
      sprintId: 's-active',
      status: 'in_progress',
      dueDate: addDaysIso(today, -1),
    }),
    makeTodo({
      id: 't-2',
      key: 'KAN-2',
      title: 'Wire the drag handlers',
      sprintId: 's-active',
      status: 'todo',
      dueDate: addDaysIso(today, 3),
    }),
    makeTodo({
      id: 't-3',
      key: 'KAN-3',
      title: 'Write the release notes',
      dueDate: addDaysIso(today, 1),
    }),
    makeTodo({
      id: 't-4',
      key: 'KAN-4',
      title: 'Review empty columns',
      sprintId: 's-active',
      status: 'done',
    }),
    makeTodo({
      id: 't-5',
      key: 'KAN-5',
      title: 'Plan the launch checklist',
      sprintId: 's-planned',
      dueDate: addDaysIso(today, 10),
    }),
    makeTodo({
      id: 't-6',
      key: 'KAN-6',
      title: 'Prepare the demo script',
      sprintId: 's-undated',
      dueDate: addDaysIso(today, 4),
    }),
  ];
}

function seedSprints(todos: Todo[]): Sprint[] {
  return [
    makeSprint({
      id: 's-active',
      name: 'Sprint 4',
      status: 'active',
      startDate: addDaysIso(today, -2),
      endDate: addDaysIso(today, 5),
      stats: statsFor(todos.filter((todo) => todo.sprintId === 's-active')),
    }),
    makeSprint({
      id: 's-planned',
      name: 'Sprint 5',
      status: 'planned',
      startDate: addDaysIso(today, 8),
      endDate: addDaysIso(today, 20),
      stats: statsFor(todos.filter((todo) => todo.sprintId === 's-planned')),
    }),
    makeSprint({
      id: 's-done',
      name: 'Sprint 3',
      status: 'completed',
      startDate: addDaysIso(today, -20),
      endDate: addDaysIso(today, -6),
      completedAt: '2026-10-30T17:00:00.000Z',
      completedStats: { ...statsFor([]), carriedOver: 0 },
    }),
    makeSprint({
      id: 's-undated',
      name: 'Sprint 6',
      status: 'planned',
      stats: statsFor(todos.filter((todo) => todo.sprintId === 's-undated')),
    }),
  ];
}

function readBody(config: AxiosRequestConfig): Record<string, unknown> {
  const raw = config.data;
  if (typeof raw === 'string') return JSON.parse(raw) as Record<string, unknown>;
  if (raw && typeof raw === 'object') return raw as Record<string, unknown>;
  return {};
}

function mockTimelineBackend(sprints: Sprint[], todos: Todo[]) {
  return mockApi((config) => {
    const method = (config.method ?? 'get').toLowerCase();
    const url = config.url ?? '';

    if (url === '/auth/me') return { status: 200, data: { user: demoUser } };
    if (url === '/projects') return { status: 200, data: { projects: [project] } };
    if (url === '/projects/p-1' && method === 'get') {
      return { status: 200, data: { project } };
    }
    if (url === '/projects/p-1/sprints' && method === 'get') {
      return { status: 200, data: { sprints } };
    }
    if (url === '/projects/p-1/todos' && method === 'get') {
      return { status: 200, data: { todos } };
    }
    if (url === '/assets/backgrounds') {
      return { status: 200, data: { backgrounds: [] } };
    }
    if (url === '/ai/status') {
      return { status: 200, data: { mode: 'mock', model: null } };
    }

    // The todo edit dialog saves through PATCH; echo the body back.
    const todoMatch = /^\/todos\/([^/]+)$/.exec(url);
    if (todoMatch && method === 'patch') {
      const todo = todos.find((item) => item.id === todoMatch[1]);
      return { status: 200, data: { todo: { ...todo, ...readBody(config) } } };
    }

    return { status: 404, data: { error: { code: 'NOT_FOUND', message: 'Not found' } } };
  });
}

function renderApp(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('project timeline', () => {
  beforeEach(() => {
    localStorage.clear();
    useAuthStore.setState({ user: demoUser, token: 'jwt-token', isAuthenticated: true });
  });

  it('draws dated sprints, due markers, today and the undated backlog', async () => {
    const todos = seedTodos();
    const sprints = seedSprints(todos);
    mockTimelineBackend(sprints, todos);
    renderApp('/projects/p-1/timeline');

    await screen.findByRole('heading', { name: 'Timeline' });
    const chart = await screen.findByRole('region', { name: 'Project timeline' });

    // Every dated sprint has a row and a bar that links to its detail.
    expect(within(chart).getByRole('link', { name: 'Open Sprint 4' })).toHaveAttribute(
      'href',
      '/projects/p-1/sprints/s-active',
    );
    expect(within(chart).getByRole('link', { name: 'Open Sprint 5' })).toHaveAttribute(
      'href',
      '/projects/p-1/sprints/s-planned',
    );
    expect(within(chart).getByRole('link', { name: 'Open Sprint 3' })).toHaveAttribute(
      'href',
      '/projects/p-1/sprints/s-done',
    );

    // The undated sprint stays out of the chart but is still listed.
    expect(within(chart).queryByRole('link', { name: 'Open Sprint 6' })).not.toBeInTheDocument();
    expect(screen.getByText('Not on the timeline yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Sprint 6/ })).toHaveAttribute(
      'href',
      '/projects/p-1/sprints/s-undated',
    );

    // The summary counts the dated window, not every sprint.
    expect(screen.getByText('3 sprints on the timeline')).toBeInTheDocument();
    expect(screen.getByText('5 due dates')).toBeInTheDocument();
    expect(within(chart).getByText('Today')).toBeInTheDocument();

    // A past due date is marked as overdue; a future one is not.
    const overdue = screen.getByRole('button', {
      name: `1 todo due ${formatTimelineTick(addDaysIso(today, -1))}`,
    });
    expect(overdue).toHaveClass('bg-rose-500');
    expect(
      screen.getByRole('button', {
        name: `1 todo due ${formatTimelineTick(addDaysIso(today, 3))}`,
      }),
    ).toHaveClass('bg-tone');

    // Dated backlog work gets its own row, with both of its markers.
    expect(within(chart).getByText('Backlog & unscheduled')).toBeInTheDocument();
    expect(within(chart).getByText('2 due dates')).toBeInTheDocument();
  });

  it('opens a todo when its due marker is clicked', async () => {
    const todos = seedTodos();
    mockTimelineBackend(seedSprints(todos), todos);
    renderApp('/projects/p-1/timeline');

    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'Timeline' });

    const marker = await screen.findByRole('button', {
      name: `1 todo due ${formatTimelineTick(addDaysIso(today, 3))}`,
    });
    await user.click(marker);

    expect(
      await screen.findByRole('dialog', { name: 'KAN-2 · Edit todo' }),
    ).toBeInTheDocument();
  });

  it('explains how to get dates when the project has none', async () => {
    const sprints = [makeSprint({ id: 's-1', name: 'Sprint 1', status: 'planned' })];
    const todos = [makeTodo({ id: 't-1', key: 'KAN-1', title: 'First todo' })];
    mockTimelineBackend(sprints, todos);
    renderApp('/projects/p-1/timeline');

    await screen.findByText('No dates on the timeline yet');
    expect(screen.queryByRole('region', { name: 'Project timeline' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open sprints' })).toHaveAttribute(
      'href',
      '/projects/p-1/sprints',
    );
    expect(screen.getByRole('link', { name: 'Open backlog' })).toHaveAttribute(
      'href',
      '/projects/p-1/backlog',
    );
  });
});
