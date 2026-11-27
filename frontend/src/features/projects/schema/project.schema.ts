import { z } from 'zod';
import { lt } from '../../../i18n';
import { PROJECT_ICONS } from '../../../types/api';
import { PROJECT_LIMITS } from '../constants/projects.constants';

/**
 * Zod mirrors the server rules: name 1–80, description ≤ 500, key 2–6 letters
 * (uppercased). A blank key is allowed on create; the server generates one.
 */
export const projectKeySchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z]{2,6}$/, { error: () => lt('Use 2–6 letters') })
  .transform((value) => value.toUpperCase());

export const optionalProjectKeySchema = z
  .string()
  .trim()
  .refine((value) => value === '' || /^[A-Za-z]{2,6}$/.test(value), {
    error: () => lt('Use 2–6 letters'),
  })
  .transform((value) => value.toUpperCase());

const nameSchema = z
  .string()
  .trim()
  .min(1, { error: () => lt('Name is required') })
  .max(PROJECT_LIMITS.nameMax, { error: () => lt('Keep the name under {max} characters', { max: PROJECT_LIMITS.nameMax }) });

const descriptionSchema = z
  .string()
  .trim()
  .max(
    PROJECT_LIMITS.descriptionMax,
    { error: () => lt('Keep the description under {max} characters', { max: PROJECT_LIMITS.descriptionMax }) },
  );

const backgroundSchema = z.string().nullable().optional();
const iconSchema = z.enum(PROJECT_ICONS).optional();

export const createProjectSchema = z.object({
  name: nameSchema,
  key: optionalProjectKeySchema,
  description: descriptionSchema,
  background: backgroundSchema,
  icon: iconSchema,
});

export const updateProjectSchema = z.object({
  name: nameSchema,
  key: projectKeySchema,
  description: descriptionSchema,
  background: backgroundSchema,
  icon: iconSchema,
});

export type CreateProjectSchema = z.infer<typeof createProjectSchema>;
export type UpdateProjectSchema = z.infer<typeof updateProjectSchema>;
