import { useMutation } from '@tanstack/react-query';
import { aiService } from '../../../services/ai';
import type { ImproveTodoResponse } from '../../../types/api';

/**
 * Suggests an improved version of one todo. It is a suggestion only: the
 * dialog fills its fields with it and the user still has to press Save.
 */
export function useImproveTodo(todoId: string) {
  return useMutation<ImproveTodoResponse, unknown, void>({
    mutationFn: () => aiService.improveTodo(todoId),
  });
}
