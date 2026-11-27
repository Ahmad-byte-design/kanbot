import { useQuery } from '@tanstack/react-query';
import { todosService } from '../../../services/todos';
import { todoKeys } from '../query-keys';

/**
 * GET /todos/:id/analysis. Mount the consuming component only when the user
 * asks for resources, so opening a todo costs no extra request.
 */
export function useTodoAnalysis(todoId: string) {
  return useQuery({
    queryKey: todoKeys.analysis(todoId),
    queryFn: () => todosService.analyze(todoId),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}
