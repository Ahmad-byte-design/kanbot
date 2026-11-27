import { z } from 'zod';
import { STORY_POINTS, TODO_PRIORITIES, TODO_STATUSES, TODO_TYPES } from '../../../types/api';
import { lt } from '../../../i18n';
import { TODO_LIMITS } from '../constants/backlog.constants';

function splitLabels(value: string): string[] {
  const seen = new Set<string>();
  const labels: string[] = [];

  for (const part of value.split(',')) {
    const label = part.trim();
    if (!label || seen.has(label.toLowerCase())) continue;
    seen.add(label.toLowerCase());
    labels.push(label);
  }

  return labels;
}

const labelsField = z
  .string()
  .superRefine((value, ctx) => {
    const labels = splitLabels(value);
    if (labels.length > TODO_LIMITS.labelsMax) {
      ctx.addIssue({
        code: 'custom',
        message: lt('Use at most {max} labels', { max: TODO_LIMITS.labelsMax }),
      });
    }
    if (labels.some((label) => label.length > TODO_LIMITS.labelMax)) {
      ctx.addIssue({
        code: 'custom',
        message: lt('Keep each label under {max} characters', { max: TODO_LIMITS.labelMax }),
      });
    }
  })
  .transform(splitLabels);

const dueDateField = z
  .string()
  .refine((value) => value === '' || z.iso.date().safeParse(value).success, {
    error: () => lt('Enter a valid date'),
  })
  .transform((value) => (value === '' ? null : value));

const storyPointsField = z
  .enum(STORY_POINTS.map((points) => String(points)) as [string, ...string[]])
  .or(z.literal(''))
  .transform((value) => (value === '' ? null : (Number(value) as (typeof STORY_POINTS)[number])));

export const todoFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, { error: () => lt('Title is required') })
    .max(TODO_LIMITS.titleMax, { error: () => lt('Keep the title under {max} characters', { max: TODO_LIMITS.titleMax }) }),
  description: z
    .string()
    .max(
      TODO_LIMITS.descriptionMax,
      { error: () => lt('Keep the description under {max} characters', { max: TODO_LIMITS.descriptionMax }) },
    ),
  type: z.enum(TODO_TYPES),
  status: z.enum(TODO_STATUSES),
  priority: z.enum(TODO_PRIORITIES),
  storyPoints: storyPointsField,
  labels: labelsField,
  subtasks: z
    .array(
      z.object({
        title: z
          .string()
          .trim()
          .min(1, { error: () => lt('Subtask title is required') })
          .max(TODO_LIMITS.titleMax, { error: () => lt('Keep each subtask under {max} characters', { max: TODO_LIMITS.titleMax }) }),
        done: z.boolean(),
      }),
    )
    .max(50, { error: () => lt('Use at most 50 subtasks') }),
  dueDate: dueDateField,
  sprintId: z.string().transform((value) => (value === '' ? null : value)),
});

export const quickTodoSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, { error: () => lt('Title is required') })
    .max(TODO_LIMITS.titleMax, { error: () => lt('Keep the title under {max} characters', { max: TODO_LIMITS.titleMax }) }),
  type: z.enum(TODO_TYPES).default('task'),
});

export type TodoFormSchema = z.infer<typeof todoFormSchema>;
export type QuickTodoSchema = z.infer<typeof quickTodoSchema>;
