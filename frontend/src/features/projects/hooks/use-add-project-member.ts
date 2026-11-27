import { useMutation, useQueryClient } from '@tanstack/react-query';
import { projectsService } from '../../../services/projects';
import { projectKeys } from '../query-keys';
import type { GroupMember } from '../../../types/api';

/**
 * Invite an existing account to a project. The server attaches (or lazily
 * creates) the project's private sharing container, so the project list and
 * detail need to refresh.
 */
export function useAddProjectMember(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation<GroupMember, unknown, string>({
    mutationFn: async (email) => (await projectsService.addMember(projectId, { email })).member,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: projectKeys.list() });
      void queryClient.invalidateQueries({ queryKey: projectKeys.detail(projectId) });
      void queryClient.invalidateQueries({ queryKey: projectKeys.members(projectId) });
    },
  });
}
