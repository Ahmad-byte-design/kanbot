import { useMutation, useQueryClient } from '@tanstack/react-query';
import { todosService } from '../../../services/todos';
import type { SprintBoardResponse, Todo, TodoStatus } from '../../../types/api';
import { projectKeys } from '../../projects/query-keys';
import type { ProjectListItem } from '../../projects/types/projects.types';
import { moveBoardTodo } from '../../sprints/lib/sprint-cache';
import { sprintKeys } from '../../sprints/query-keys';
import { invalidateTodoDependents } from '../lib/backlog-cache';
import { todoKeys } from '../query-keys';

export interface UpdateTodoStatusInput {
  todo: Todo;
  status: TodoStatus;
}

interface StatusContext {
  previousBacklog?: Todo[];
  previousProject?: Todo[];
  previousBoard?: SprintBoardResponse;
}

/**
 * BL-8 / SPR-5: the only write a Group Member may perform. The request body is
 * exactly `{ status }`; the server rejects every other field. Caches update
 * optimistically so a member's board drag feels instant and rolls back if the
 * server refuses the move.
 */
export function useUpdateTodoStatus(projectId: string) {
  const queryClient = useQueryClient();
  const backlogKey = todoKeys.backlog(projectId);
  const projectTodosKey = todoKeys.project(projectId);

  return useMutation<Todo, unknown, UpdateTodoStatusInput, StatusContext>({
    mutationFn: async ({ todo, status }) => (await todosService.updateStatus(todo.id, status)).todo,
    onMutate: async ({ todo, status }) => {
      await queryClient.cancelQueries({ queryKey: backlogKey });
      await queryClient.cancelQueries({ queryKey: projectTodosKey });

      const previousBacklog = queryClient.getQueryData<Todo[]>(backlogKey);
      const previousProject = queryClient.getQueryData<Todo[]>(projectTodosKey);

      const applyStatus = (todos: Todo[] | undefined) =>
        todos?.map((item) =>
          item.id === todo.id ? { ...item, status } : item,
        );

      if (previousBacklog) queryClient.setQueryData<Todo[]>(backlogKey, applyStatus(previousBacklog));
      if (previousProject) queryClient.setQueryData<Todo[]>(projectTodosKey, applyStatus(previousProject));

      let previousBoard: SprintBoardResponse | undefined;
      if (todo.sprintId) {
        const boardKey = sprintKeys.board(projectId, todo.sprintId);
        await queryClient.cancelQueries({ queryKey: boardKey });
        previousBoard = queryClient.getQueryData<SprintBoardResponse>(boardKey);

        if (previousBoard) {
          const targetLength = (previousBoard.columns[status] ?? []).length;
          const project = queryClient.getQueryData<ProjectListItem>(
            projectKeys.detail(projectId),
          );
          const doneStatusIds = project?.statuses?.filter((item) => item.done).map((item) => item.id);
          queryClient.setQueryData<SprintBoardResponse>(
            boardKey,
            moveBoardTodo(previousBoard, todo.id, status, targetLength, doneStatusIds),
          );
        }
      }

      return { previousBacklog, previousProject, previousBoard };
    },
    onError: (_error, { todo }, context) => {
      if (context?.previousBacklog) {
        queryClient.setQueryData(backlogKey, context.previousBacklog);
      }
      if (context?.previousProject) {
        queryClient.setQueryData(projectTodosKey, context.previousProject);
      }
      if (todo.sprintId && context?.previousBoard) {
        queryClient.setQueryData(
          sprintKeys.board(projectId, todo.sprintId),
          context.previousBoard,
        );
      }
    },
    onSuccess: () => invalidateTodoDependents(queryClient, projectId),
  });
}
