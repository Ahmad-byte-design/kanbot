import { z } from 'zod';
import { lt } from '../../../i18n';
import { AI_LIMITS } from '../constants/ai.constants';
import type { GenerateTodosFormValues, PlanSprintFormValues } from '../types/ai.types';

/** AI-2: the prompt; the assistant decides how many todos the request needs. */
export const generateTodosSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(AI_LIMITS.promptMin, { error: () => lt('Describe what you want the assistant to draft') })
    .max(AI_LIMITS.promptMax, { error: () => lt('Keep the description under {max} characters', { max: AI_LIMITS.promptMax }) }),
});

export function generateTodosRequest(values: GenerateTodosFormValues) {
  return { prompt: values.prompt.trim() };
}

/** AI-3: capacity is required, whole and in range; focus is optional. */
export const planSprintSchema = z.object({
  capacity: z
    .string()
    .trim()
    .min(1, { error: () => lt('Enter your capacity in story points') })
    .refine((value) => /^\d+$/.test(value), { error: () => lt('Use a whole number') })
    .refine(
      (value) =>
        Number(value) >= AI_LIMITS.capacityMin && Number(value) <= AI_LIMITS.capacityMax,
      { error: () => lt('Capacity must be between {min} and {max} points', { min: AI_LIMITS.capacityMin, max: AI_LIMITS.capacityMax }) },
    ),
  focus: z
    .string()
    .trim()
    .max(AI_LIMITS.focusMax, { error: () => lt('Keep the focus under {max} characters', { max: AI_LIMITS.focusMax }) }),
});

export function planSprintRequest(values: PlanSprintFormValues) {
  const focus = values.focus.trim();
  return {
    capacity: Number(values.capacity),
    ...(focus ? { focus } : {}),
  };
}
