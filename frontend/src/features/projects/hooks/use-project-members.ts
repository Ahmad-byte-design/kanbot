import { useQuery } from '@tanstack/react-query';
import { projectsService } from '../../../services/projects';
import type { GroupMember } from '../../../types/api';
import { projectKeys } from '../query-keys';

/**
 * The people who share a project: its backing group's owner and members,
 * whether or not they are online right now. Presence only knows about live
 * sessions, so the roster uses this list to include offline collaborators too.
 */
export function useProjectMembers(
  projectId: string | undefined,
  options: { enabled?: boolean } = {},
) {
  return useQuery<GroupMember[]>({
    queryKey: projectKeys.members(projectId ?? ''),
    queryFn: async () => (await projectsService.members(projectId as string)).members,
    enabled: Boolean(projectId) && (options.enabled ?? true),
    staleTime: 30_000,
  });
}
