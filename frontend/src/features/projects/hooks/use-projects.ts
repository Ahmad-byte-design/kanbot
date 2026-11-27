import { useQuery } from '@tanstack/react-query';
import { projectsService } from '../../../services/projects';
import { projectKeys } from '../query-keys';
import type { ProjectListItem } from '../types/projects.types';

/** PRJ-1 + PRJ-5: the full project list, newest activity first (server order). */
export function useProjects() {
  return useQuery<ProjectListItem[]>({
    queryKey: projectKeys.list(),
    queryFn: async () => (await projectsService.list()).projects,
    // Projects can also be created through the MCP server (Claude), which is a
    // separate process. Poll the cheap list so those projects appear without a
    // manual browser refresh.
    refetchInterval: 15_000,
    refetchOnWindowFocus: true,
  });
}
