import { z } from 'zod';
import { STORY_POINTS, TODO_PRIORITIES, TODO_TYPES } from '../types/api.js';

export const dateOnly = z.iso.date('Use the format YYYY-MM-DD');
/** A project-owned status id, e.g. "todo", "in_progress" or "testing". */
export const status = z
  .string()
  .trim()
  .min(1, 'Choose a status')
  .max(40)
  .regex(/^[a-z0-9_]+$/, 'Invalid status');
export const priority = z.enum(TODO_PRIORITIES);
export const todoType = z.enum(TODO_TYPES);
export const storyPoints = z
  .number()
  .refine((n): n is (typeof STORY_POINTS)[number] => (STORY_POINTS as readonly number[]).includes(n), {
    message: `Story points must be one of ${STORY_POINTS.join(', ')}`,
  });

/** Client-sent checklist items; the route/DB assigns stable ids. */
export const subtaskInput = z.object({
  title: z.string().trim().min(1, 'Subtask title is required').max(200),
  done: z.boolean().default(false),
});

export const subtaskInputs = z.array(subtaskInput).max(50).default([]);

export const createTodoSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: z.string().max(5000).default(''),
  type: todoType.default('task'),
  status: status.optional(),
  priority: priority.default('medium'),
  storyPoints: storyPoints.nullable().default(null),
  labels: z.array(z.string().trim().min(1).max(30)).max(10).default([]),
  subtasks: subtaskInputs.default([]),
  dueDate: dateOnly.nullable().default(null),
  sprintId: z.string().nullable().default(null),
});

export const updateTodoSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(200),
    description: z.string().max(5000),
    type: todoType,
    status,
    priority,
    storyPoints: storyPoints.nullable(),
    labels: z.array(z.string().trim().min(1).max(30)).max(10),
    subtasks: subtaskInputs,
    dueDate: dateOnly.nullable(),
    sprintId: z.string().nullable(),
  })
  .partial();
