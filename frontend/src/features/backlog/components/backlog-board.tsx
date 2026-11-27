import { lt } from '../../../i18n';
import { useState } from 'react';
import type { DragEvent } from 'react';
import { Alert } from '../../../components/ui';
import { errorMessage } from '../../../services/client';
import type { Sprint, Todo, TodoStatus } from '../../../types/api';
import { TODO_MESSAGES } from '../constants/backlog.constants';
import { useMoveTodo } from '../hooks/use-move-todo';
import { dropPosition } from '../lib/todo-meta';
import { TodoCard } from './todo-card';

interface BacklogBoardProps {
  projectId: string;
  todos: Todo[];
  sprints: Sprint[];
  canReorder: boolean;
  reorderHint: string;
  /** Group members may only change status; owner-only actions stay hidden. */
  canManage?: boolean;
  onOpen: (todo: Todo) => void;
  onImprove: (todo: Todo) => void;
  onAnalysis: (todo: Todo) => void;
  onDelete: (todo: Todo) => void;
  onMoveToStatus: (todo: Todo, status: TodoStatus) => void;
  onMoveToSprint: (todo: Todo, sprintId: string) => void;
  /** Lets the page highlight sprint drop targets while a backlog row is dragged. */
  onDragStateChange?: (todo: Todo | null) => void;
}

/**
 * BL-1 / BL-5 / BL-7: the backlog as one ordered list.
 *
 * A todo's status is metadata inside the row, not a section it lives in, so the
 * server order reads from top to bottom without jumping between columns. The
 * grip reorders the whole list; status changes stay in each row's action menu.
 */
export function BacklogBoard({
  projectId,
  todos,
  sprints,
  canReorder,
  reorderHint,
  canManage = true,
  onOpen,
  onImprove,
  onAnalysis,
  onDelete,
  onMoveToStatus,
  onMoveToSprint,
  onDragStateChange,
}: BacklogBoardProps) {
  const moveTodo = useMoveTodo(projectId);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const draggingTodo = draggingId ? todos.find((todo) => todo.id === draggingId) : undefined;
  const canDrag = canReorder;

  function clearDrag() {
    setDraggingId(null);
    setOverId(null);
    onDragStateChange?.(null);
  }

  function moveTo(todoId: string, position: number) {
    moveTodo.mutate({ todoId, position });
  }

  function handleCardDrop(target: Todo) {
    if (!canDrag || !draggingTodo || draggingTodo.id === target.id) {
      clearDrag();
      return;
    }

    moveTo(draggingTodo.id, dropPosition(todos, draggingTodo.id, target.id));
    clearDrag();
  }

  function handleListDrop(event: DragEvent<HTMLUListElement>) {
    event.preventDefault();
    if (!canDrag || !draggingTodo) {
      clearDrag();
      return;
    }

    // Dropping in the empty space below the rows appends to the end.
    moveTo(draggingTodo.id, Math.max(0, todos.length - 1));
    clearDrag();
  }

  return (
    <div>
      {moveTodo.error ? (
        <div className="border-b border-border px-3 py-3 sm:px-5">
          <Alert
            variant="error"
            message={lt('Could not reorder the backlog. {error}', { error: errorMessage(moveTodo.error) })}
            onClose={() => moveTodo.reset()}
          />
        </div>
      ) : null}

      <div className="border-t border-border bg-board p-2 sm:p-3  ">
        <div
          role="region"
          aria-label={TODO_MESSAGES.boardLabel}
          className="mx-auto flex max-w-5xl flex-col gap-2 "
        >

          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 text-[11px] text-muted-foreground">
            <span>
              {todos.length} {todos.length === 1 ? 'todo' : 'todos'} in one list
            </span>
            <span>{canDrag ? lt('Drag a row to reorder it.') : reorderHint}</span>
          </div>

          <ul
            aria-label={TODO_MESSAGES.boardLabel}
            onDragOver={(event) => {
              if (!canDrag || !draggingId) return;
              event.preventDefault();
            }}
            onDrop={handleListDrop}
            className="flex flex-col gap-1.5 "
          >
            {todos.map((todo, index) => (
              <TodoCard
                key={todo.id}
                todo={todo}
                sprints={sprints}
                canReorder={canDrag}
                reorderHint={reorderHint}
                canManage={canManage}
                isFirst={index === 0}
                isLast={index === todos.length - 1}
                dragging={draggingId === todo.id}
                dropTarget={overId === todo.id && draggingId !== todo.id}
                onOpen={onOpen}
                onImprove={onImprove}
                onAnalysis={onAnalysis}
                onDelete={onDelete}
                onMoveTop={(item) => moveTo(item.id, 0)}
                onMoveBottom={(item) => moveTo(item.id, Math.max(0, todos.length - 1))}
                onMoveToStatus={onMoveToStatus}
                onMoveToSprint={onMoveToSprint}
                onDragStart={(item) => {
                  moveTodo.reset();
                  setDraggingId(item.id);
                  onDragStateChange?.(item);
                }}
                onDragEnd={clearDrag}
                onDragOver={(item) => {
                  if (!draggingId || draggingId === item.id) return;
                  setOverId(item.id);
                }}
                onDragLeave={(item) => {
                  setOverId((current) => (current === item.id ? null : current));
                }}
                onDrop={handleCardDrop}
              />
            ))}

            {todos.length === 0 ? (
              <li className="grid min-h-16 place-items-center rounded-lg border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
                {TODO_MESSAGES.emptyColumn}
              </li>
            ) : null}
          </ul>
        </div>
      </div>
    </div>
  );
}
