/**
 * Zod schemas for MCP tool arguments and results.
 *
 * Project input rules mirror `routes/projects.routes.ts` (the REST contract).
 * Todo input rules reuse the same schemas as the REST routes directly, so both
 * surfaces accept exactly the same payloads.
 */
import { z } from 'zod';
import {
  PROJECT_ICONS,
  type ProjectIcon,
} from '../../types/api.js';
import { createTodoSchema, priority, status, subtaskInput, todoType, updateTodoSchema } from '../../routes/schemas.js';

// ───────────────────────────── Shared ─────────────────────────────

export const idSchema = z.uuid().describe('A Kanbot UUID (project or todo id).');

export const actingUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
});

export const projectStatusSchema = z.object({
  id: z.string(),
  name: z.string(),
  color: z.string(),
  done: z.boolean(),
  order: z.number(),
});

export const projectViewSchema = z.object({
  id: z.string(),
  name: z.string(),
  key: z.string(),
  description: z.string(),
  background: z.string().nullable(),
  icon: z.string(),
  statuses: z.array(projectStatusSchema),
  groupId: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  stats: z.object({
    backlogCount: z.number(),
    totalTodos: z.number(),
    activeSprint: z.object({ id: z.string(), name: z.string() }).nullable(),
  }),
  group: z.object({ id: z.string(), name: z.string(), memberCount: z.number() }).nullable(),
  access: z.enum(['owner', 'member']),
});

export const todoViewSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  sprintId: z.string().nullable(),
  key: z.string(),
  title: z.string(),
  description: z.string(),
  type: z.string(),
  status: z.string(),
  priority: z.string(),
  storyPoints: z.number().nullable(),
  labels: z.array(z.string()),
  subtasks: z.array(z.object({ id: z.string(), title: z.string(), done: z.boolean() })),
  dueDate: z.string().nullable(),
  order: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
  completedAt: z.string().nullable(),
});

// ───────────────────────────── Project inputs ─────────────────────────────

const backgroundSchema = z
  .string()
  .trim()
  .regex(/^bg-[a-z0-9-]+$/, 'Unknown background')
  .nullable()
  .describe('A shipped background id such as "bg-1", or null for no image.');

const iconSchema = z.enum(PROJECT_ICONS as [ProjectIcon, ...ProjectIcon[]]);

const keySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{2,6}$/, 'Key must be 2–6 letters')
  .describe('2–6 uppercase letters used to build todo keys, e.g. "KAN" → "KAN-12".');

export const listProjectsInput = z.strictObject({});

export const getProjectInput = z.strictObject({
  projectId: idSchema,
});

export const createProjectInput = z.strictObject({
  name: z.string().trim().min(1, 'Name is required').max(80).describe('Project name (1–80 characters).'),
  key: keySchema.optional(),
  description: z.string().trim().max(500).default('').describe('Optional description (max 500 characters).'),
  background: backgroundSchema.optional().default(null),
  icon: iconSchema.optional().default('layers'),
  groupId: z
    .string()
    .min(1)
    .nullable()
    .optional()
    .default(null)
    .describe('Optional group id, owned by the acting user, to create the project inside. Null creates a personal project.'),
});

export const updateProjectInput = z
  .strictObject({
    projectId: idSchema,
    name: z.string().trim().min(1, 'Name is required').max(80).optional(),
    key: keySchema.optional(),
    description: z.string().trim().max(500).optional(),
    background: backgroundSchema.optional(),
    icon: iconSchema.optional(),
  })
  .refine((value) => Object.keys(value).some((field) => field !== 'projectId'), {
    message: 'Provide at least one field to update.',
  });

export const deleteProjectInput = z.strictObject({
  projectId: idSchema,
  confirm: z.literal(true).describe('Must be true. Deleting a project also deletes its sprints and todos.'),
});

// ───────────────────────────── Project outputs ─────────────────────────────

export const listProjectsOutput = z.object({
  actingUser: actingUserSchema,
  count: z.number(),
  projects: z.array(projectViewSchema),
});

export const projectOutput = z.object({
  actingUser: actingUserSchema,
  project: projectViewSchema,
});

export const deleteProjectOutput = z.object({
  actingUser: actingUserSchema,
  deleted: z.object({
    id: z.string(),
    name: z.string(),
    key: z.string(),
    deletedTodos: z.number(),
    deletedSprints: z.number(),
    removedAutoGroup: z.boolean(),
  }),
});

// ───────────────────────────── Todo inputs ─────────────────────────────

export const listTodosInput = z.strictObject({
  projectId: idSchema.optional().describe('Only return todos from this project. Omit to search every visible project.'),
  sprintId: z
    .string()
    .optional()
    .describe('A sprint id, or the literal "backlog" for todos without a sprint. Omit for all todos.'),
  status: status.optional(),
  priority: priority.optional(),
  type: todoType.optional(),
  search: z.string().trim().max(100).optional().describe('Case-insensitive match on key, title, description and labels.'),
});

export const getTodoInput = z.strictObject({
  todoId: idSchema,
});

export const createTodoInput = createTodoSchema
  .extend({
    projectId: idSchema.describe('The project that will own the new todo.'),
  })
  .strict();

/**
 * `updateTodoSchema.subtasks` carries a `.default([])` from the shared REST
 * schema. Defaults are useful on create, but on update they would wipe an
 * existing checklist when the field is omitted. Override it with an optional
 * schema that has no default.
 */
export const updateTodoInput = z
  .object({
    ...updateTodoSchema.shape,
    todoId: idSchema,
    subtasks: z.array(subtaskInput).max(50).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).some((field) => field !== 'todoId'), {
    message: 'Provide at least one field to update.',
  });

export const deleteTodoInput = z.strictObject({
  todoId: idSchema,
  confirm: z.literal(true).describe('Must be true. Deleting a todo is permanent.'),
});

// ───────────────────────────── Todo outputs ─────────────────────────────

export const listTodosOutput = z.object({
  actingUser: actingUserSchema,
  count: z.number(),
  todos: z.array(todoViewSchema),
});

export const todoOutput = z.object({
  actingUser: actingUserSchema,
  todo: todoViewSchema,
});

export const deleteTodoOutput = z.object({
  actingUser: actingUserSchema,
  deleted: z.object({
    id: z.string(),
    key: z.string(),
    title: z.string(),
    projectId: z.string(),
  }),
});
