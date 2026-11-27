import { randomUUID } from 'node:crypto';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { db, type ProjectRecord, type TodoRecord } from '../../db/store.js';
import { badRequest } from '../../lib/errors.js';
import { projectsVisibleTo } from '../../services/access.service.js';
import {
  applyStatus,
  assertMovable,
  assertOpenSprint,
  byOrder,
  defaultStatusId,
  getOwnedProject,
  getOwnedTodo,
  getProject,
  getTodo,
  hasStatus,
  listOf,
  moveTodo,
  nextOrder,
  now,
  renumber,
  statusRanks,
  toTodo,
} from '../../services/board.service.js';
import type { Todo, TodoSubtaskInput } from '../../types/api.js';
import { resolveActingUser, toActingUserRef } from '../utils/context.js';
import { withReadTransaction, withWriteTransaction } from '../utils/data.js';
import { ok, runTool } from '../utils/result.js';
import {
  createTodoInput,
  deleteTodoInput,
  deleteTodoOutput,
  getTodoInput,
  listTodosInput,
  listTodosOutput,
  todoOutput,
  updateTodoInput,
} from '../utils/validation.js';

type CreateTodoArgs = z.infer<typeof createTodoInput>;
type UpdateTodoArgs = z.infer<typeof updateTodoInput>;
type ListTodosArgs = z.infer<typeof listTodosInput>;

// ── Helpers shared in behaviour with routes/todos.routes.ts ─────────────────

function assertKnownStatus(project: ProjectRecord, statusId: string | undefined) {
  if (statusId && !hasStatus(project, statusId)) {
    throw badRequest('Choose a status that exists in this project.', 'status');
  }
}

/** Builds a record appended at the end of its list. Call inside db.write. */
function buildTodo(project: ProjectRecord, input: CreateTodoArgs): TodoRecord {
  const statusId = input.status ?? defaultStatusId(project);
  const todo: TodoRecord = {
    id: randomUUID(),
    projectId: project.id,
    sprintId: input.sprintId,
    key: `${project.key}-${project.nextTodoNumber++}`,
    title: input.title,
    description: input.description,
    type: input.type,
    status: statusId,
    priority: input.priority,
    storyPoints: input.storyPoints,
    labels: input.labels,
    subtasks: toSubtaskRecords(input.subtasks),
    dueDate: input.dueDate,
    order: 0,
    createdAt: now(),
    updatedAt: now(),
    completedAt: null,
  };
  applyStatus(todo, statusId);
  todo.order = nextOrder(todo);
  return todo;
}

/** Adds stable ids to checklist items, reusing ids by position. */
function toSubtaskRecords(
  inputs: TodoSubtaskInput[],
  existing: TodoRecord['subtasks'] = [],
): TodoRecord['subtasks'] {
  return inputs.map((input, index) => ({
    id: existing[index]?.id ?? randomUUID(),
    title: input.title,
    done: input.done ?? false,
  }));
}

// ── Domain operations ───────────────────────────────────────────────────────

function listTodos(userId: string, query: ListTodosArgs): Todo[] {
  const projects = query.projectId ? [getProject(userId, query.projectId)] : projectsVisibleTo(userId);
  const projectIds = new Set(projects.map((project) => project.id));
  const ranksByProject = new Map(projects.map((project) => [project.id, statusRanks(project)]));
  const search = query.search?.toLowerCase();

  return db.data.todos
    .filter((todo) => projectIds.has(todo.projectId))
    .filter(
      (todo) =>
        query.sprintId === undefined ||
        todo.sprintId === (query.sprintId === 'backlog' ? null : query.sprintId),
    )
    .filter((todo) => !query.status || todo.status === query.status)
    .filter((todo) => !query.priority || todo.priority === query.priority)
    .filter((todo) => !query.type || todo.type === query.type)
    .filter(
      (todo) =>
        !search ||
        [todo.key, todo.title, todo.description, ...todo.labels].some((field) =>
          field.toLowerCase().includes(search),
        ),
    )
    .sort((a, b) => {
      // Cross-project lists are grouped by project; within one project this
      // matches the REST list exactly (sprint, then board column, then order).
      if (a.projectId !== b.projectId) return a.projectId.localeCompare(b.projectId);
      if (a.sprintId !== b.sprintId) return (a.sprintId ?? '').localeCompare(b.sprintId ?? '');
      const ranks = ranksByProject.get(a.projectId) ?? {};
      return (
        (a.sprintId === null ? 0 : (ranks[a.status] ?? 99) - (ranks[b.status] ?? 99)) || byOrder(a, b)
      );
    })
    .map(toTodo);
}

function createTodo(userId: string, input: CreateTodoArgs): TodoRecord {
  const project = getOwnedProject(userId, input.projectId);
  assertOpenSprint(project.id, input.sprintId);
  assertKnownStatus(project, input.status);

  return db.write((data) => {
    const todo = buildTodo(project, input);
    data.todos.push(todo);
    project.updatedAt = now();
    return todo;
  });
}

function updateTodo(userId: string, input: UpdateTodoArgs): TodoRecord {
  const { todoId, sprintId, status: newStatus, subtasks, ...fields } = input;
  const { todo, project } = getOwnedTodo(userId, todoId);

  const sprintChanges = sprintId !== undefined && sprintId !== todo.sprintId;
  if (sprintChanges || (newStatus && newStatus !== todo.status)) assertMovable(todo);
  if (sprintChanges) assertOpenSprint(project.id, sprintId);
  assertKnownStatus(project, newStatus);

  db.write(() => {
    Object.assign(todo, fields, { updatedAt: now() });
    if (subtasks) todo.subtasks = toSubtaskRecords(subtasks, todo.subtasks);
    const targetSprint = sprintId === undefined ? todo.sprintId : sprintId;
    const targetStatus = newStatus ?? todo.status;
    const listChanges =
      targetSprint !== todo.sprintId || (targetSprint !== null && targetStatus !== todo.status);
    if (listChanges) {
      // Moving to another list: append at the end of it.
      moveTodo(todo, { sprintId: targetSprint, status: targetStatus, position: Number.MAX_SAFE_INTEGER });
    } else {
      applyStatus(todo, targetStatus); // backlog todos can change status without moving
    }
    project.updatedAt = now();
  });
  return todo;
}

interface DeleteTodoResult {
  id: string;
  key: string;
  title: string;
  projectId: string;
}

function deleteTodo(userId: string, todoId: string): DeleteTodoResult {
  const { todo } = getOwnedTodo(userId, todoId);
  const deleted: DeleteTodoResult = {
    id: todo.id,
    key: todo.key,
    title: todo.title,
    projectId: todo.projectId,
  };
  db.write((data) => {
    data.todos = data.todos.filter((item) => item.id !== todo.id);
    renumber(listOf(todo));
  });
  return deleted;
}

// ── Tool registration ───────────────────────────────────────────────────────

export function registerTodoTools(server: McpServer): void {
  server.registerTool(
    'list_todos',
    {
      title: 'List todos',
      description:
        'Return Kanbot todos, optionally filtered by project, sprint ("backlog" or a sprint id), status, priority, type or a text search. Omit projectId to search every project the configured user can see.',
      inputSchema: listTodosInput,
      outputSchema: listTodosOutput,
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async (query) =>
      runTool('list_todos', () =>
        withReadTransaction(() => {
          const user = resolveActingUser();
          const todos = listTodos(user.id, query);
          return ok(
            { actingUser: toActingUserRef(user), count: todos.length, todos },
            `Found ${todos.length} todo${todos.length === 1 ? '' : 's'}.`,
          );
        }),
      ),
  );

  server.registerTool(
    'get_todo',
    {
      title: 'Get todo',
      description: 'Return one Kanbot todo by id, including its key, board status, sprint, labels and subtasks.',
      inputSchema: getTodoInput,
      outputSchema: todoOutput,
      annotations: { readOnlyHint: true, idempotentHint: true },
    },
    async ({ todoId }) =>
      runTool('get_todo', () =>
        withReadTransaction(() => {
          const user = resolveActingUser();
          const { todo } = getTodo(user.id, todoId);
          return ok(
            { actingUser: toActingUserRef(user), todo: toTodo(todo) },
            `Todo ${todo.key}: "${todo.title}".`,
          );
        }),
      ),
  );

  server.registerTool(
    'create_todo',
    {
      title: 'Create todo',
      description:
        'Create a todo in a project. The todo gets the next project key (e.g. KAN-13) and is appended to its backlog or sprint list. Status must be one of the project\'s board columns.',
      inputSchema: createTodoInput,
      outputSchema: todoOutput,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
    },
    async (args) =>
      runTool('create_todo', () =>
        withWriteTransaction(() => {
          const user = resolveActingUser();
          const todo = createTodo(user.id, args);
          return ok(
            { actingUser: toActingUserRef(user), todo: toTodo(todo) },
            `Created todo ${todo.key}: "${todo.title}".`,
          );
        }),
      ),
  );

  server.registerTool(
    'update_todo',
    {
      title: 'Update todo',
      description:
        'Update a todo\'s title, description, type, status, priority, story points, labels, subtasks, due date or sprint. Only the provided fields change; moving between columns/sprints keeps list ordering valid.',
      inputSchema: updateTodoInput,
      outputSchema: todoOutput,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    },
    async ({ todoId, ...fields }) =>
      runTool('update_todo', () =>
        withWriteTransaction(() => {
          const user = resolveActingUser();
          const todo = updateTodo(user.id, { todoId, ...fields });
          return ok(
            { actingUser: toActingUserRef(user), todo: toTodo(todo) },
            `Updated todo ${todo.key}: "${todo.title}".`,
          );
        }),
      ),
  );

  server.registerTool(
    'delete_todo',
    {
      title: 'Delete todo',
      description: 'Permanently delete a todo. Requires confirm=true. This cannot be undone.',
      inputSchema: deleteTodoInput,
      outputSchema: deleteTodoOutput,
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: false },
    },
    async ({ todoId }) =>
      runTool('delete_todo', () =>
        withWriteTransaction(() => {
          const user = resolveActingUser();
          const deleted = deleteTodo(user.id, todoId);
          return ok(
            { actingUser: toActingUserRef(user), deleted },
            `Deleted todo ${deleted.key}: "${deleted.title}".`,
          );
        }),
      ),
  );
}
