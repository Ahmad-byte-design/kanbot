import { lt } from '../../../i18n';
import { Button, Modal } from '../../../components/ui';
import type { Todo } from '../../../types/api';
import { TodoResourcesContent } from './todo-resources-content';

interface TodoResourcesDialogProps {
  todo: Todo;
  onClose: () => void;
}

/** Articles, docs and repos about a todo, opened from its action menu. */
export function TodoResourcesDialog({ todo, onClose }: TodoResourcesDialogProps) {
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={lt('Learning resources')}
      description={`${todo.key} · ${todo.title}`}
      footer={
        <Button type="button" variant="outline" onClick={onClose}>
          Close
        </Button>
      }
    >
      <TodoResourcesContent todoId={todo.id} />
    </Modal>
  );
}
