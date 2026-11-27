import type { GroupRole } from '../../../types/api';
import type { ProjectListItem } from '../types/projects.types';

/**
 * The signed-in user's effective role on a project. Older fixtures (and older
 * API responses) have no `access` field; those projects are owner-only and
 * therefore owned by the viewer.
 */
export function projectAccess(project?: Partial<ProjectListItem> | null): GroupRole {
  return project?.access ?? 'owner';
}

/** True when the viewer may change project data (project or group owner). */
export function canManageProject(project?: Partial<ProjectListItem> | null): boolean {
  return projectAccess(project) === 'owner';
}

/** The group summary, or null for older responses without one. */
export function projectGroup(
  project?: Partial<ProjectListItem> | null,
): { id: string; name: string; memberCount?: number } | null {
  return project?.group ?? null;
}

/** True once a project has at least one member besides its owner. */
export function isSharedProject(project?: Partial<ProjectListItem> | null): boolean {
  const group = projectGroup(project);
  return Boolean(group && (group.memberCount ?? 1) > 1);
}
