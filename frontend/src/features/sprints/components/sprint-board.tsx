import { lt } from '../../../i18n';
import { motion, useReducedMotion } from 'framer-motion';
import { useMemo, useRef, useState } from 'react';
import type { DragEvent } from 'react';
import { Alert } from '../../../components/ui';
import { errorMessage } from '../../../services/client';
import type { SprintBoardResponse, Todo, TodoStatus } from '../../../types/api';
import { TODO_MESSAGES } from '../../backlog/constants/backlog.constants';
import { useProjectStatuses } from '../../projects/context/project-statuses-context';
import { STATUS_DOT_CLASS } from '../../projects/lib/status-meta';
import { useUpdateTodoStatus } from '../../backlog/hooks/use-update-todo-status';
import { useMoveBoardTodo } from '../hooks/use-move-board-todo';
import { boardDropPosition, revealDelta } from '../lib/sprint-meta';
import { SprintBoardCard } from './sprint-board-card';

interface SprintBoardProps {
  projectId: string;
  sprintId: string;
  board: SprintBoardResponse;
  /** Group members may only change status; reordering stays owner-only. */
  canManage?: boolean;
  onOpen: (todo: Todo) => void;
  onAnalysis: (todo: Todo) => void;
}

/**
 * SPR-4 / SPR-5: four status columns for the active sprint.
 *
 * Unlike the backlog, each column has its own `order`, so every move posts both
 * the target `status` and a position inside that column. The optimistic update
 * lives in `useMoveBoardTodo`; this component only decides the target index.
 */
export function SprintBoard({
  projectId,
  sprintId,
  board,
  canManage = true,
  onOpen,
  onAnalysis,
}: SprintBoardProps) {
  const statuses = useProjectStatuses();
  const moveTodo = useMoveBoardTodo(projectId, sprintId);
  const updateStatus = useUpdateTodoStatus(projectId);
  const reducedMotion = useReducedMotion();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<TodoStatus | null>(null);

  const dragging = useMemo(() => {
    if (!draggingId) return undefined;
    for (const status of statuses) {
      const found = (board.columns[status.id] ?? []).find((todo) => todo.id === draggingId);
      if (found) return found;
    }
    return undefined;
  }, [board.columns, draggingId, statuses]);

  function clearDrag() {
    setDraggingId(null);
    setOverId(null);
    setOverColumn(null);
  }

  /**
   * Keep the destination column in view after a move. Dragging already
   * auto-scrolls near the edges, but a menu move can otherwise send a card to
   * a column the user cannot see. Only the board scroller moves; the page
   * itself never scrolls.
   */
  function revealColumn(status: TodoStatus) {
    requestAnimationFrame(() => {
      const scroller = scrollerRef.current;
      if (!scroller || scroller.scrollWidth <= scroller.clientWidth) return;

      const column = Array.from(
        scroller.querySelectorAll<HTMLElement>('[data-board-status]'),
      ).find((element) => element.dataset.boardStatus === status);
      if (!column || typeof scroller.scrollTo !== 'function') return;

      const delta = revealDelta(
        scroller.getBoundingClientRect(),
        column.getBoundingClientRect(),
      );
      if (delta === 0) return;

      scroller.scrollTo({
        left: scroller.scrollLeft + delta,
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    });
  }

  function move(todo: Todo, status: TodoStatus, position: number) {
    if (!canManage) {
      // Members have no order control: the server appends the todo to the end
      // of the target status column through the strict status endpoint.
      if (todo.status === status) return;
      updateStatus.mutate({ todo, status });
      clearDrag();
      revealColumn(status);
      return;
    }

    moveTodo.mutate({ todoId: todo.id, status, position });
    clearDrag();
    revealColumn(status);
  }

  function handleCardDrop(target: Todo) {
    if (!dragging || dragging.id === target.id) {
      clearDrag();
      return;
    }

    if (!canManage && dragging.status === target.status) {
      clearDrag();
      return;
    }

    move(
      dragging,
      target.status,
      boardDropPosition(board.columns, dragging.id, target.status, target.id),
    );
  }

  function handleColumnDrop(event: DragEvent<HTMLUListElement>, status: TodoStatus) {
    event.preventDefault();
    if (!dragging) {
      clearDrag();
      return;
    }

    if (!canManage && dragging.status === status) {
      clearDrag();
      return;
    }

    move(dragging, status, boardDropPosition(board.columns, dragging.id, status));
  }

  function changeStatus(todo: Todo, status: TodoStatus) {
    if (todo.status === status) return;
    move(todo, status, (board.columns[status] ?? []).length);
  }

  return (
    <div className="mt-4">
      {moveTodo.error ? (
        <div className="mb-3">
          <Alert
            variant="error"
            message={lt('Could not move the card. {error}', { error: errorMessage(moveTodo.error) })}
            onClose={() => moveTodo.reset()}
          />
        </div>
      ) : null}

      {updateStatus.error ? (
        <div className="mb-3">
          <Alert
            variant="error"
            message={lt('Could not change the status. {error}', { error: errorMessage(updateStatus.error) })}
            onClose={() => updateStatus.reset()}
          />
        </div>
      ) : null}

      <div
        ref={scrollerRef}
        role="region"
        aria-label={lt('Sprint board')}
        className="flex gap-2.5 overflow-x-auto pb-2"
      >
        {statuses.map((status, index) => {
          const columnTodos = board.columns[status.id] ?? [];
          const points = columnTodos.reduce((sum, todo) => sum + (todo.storyPoints ?? 0), 0);
          const isDropColumn = Boolean(dragging) && overColumn === status.id;
          const dot = STATUS_DOT_CLASS[status.color];

          return (
            <motion.section
              key={status.id}
              data-board-status={status.id}
              aria-label={lt('{name} column', { name: status.name })}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: index * 0.035, ease: [0.22, 1, 0.36, 1] }}
              className={[
                // One full column on phones, two on tablets and four on desktop.
                // Statuses beyond that stay reachable by scrolling horizontally.
                'relative flex min-h-[15rem] w-full min-w-0 shrink-0 grow-0 flex-col overflow-hidden rounded-lg border bg-muted/30 transition-colors sm:w-[calc(50%-0.3125rem)] sm:grow lg:w-[calc(25%-0.46875rem)]',
                isDropColumn ? 'border-primary/50 bg-primary/[0.03]' : 'border-border',
              ].join(' ')}
            >
              <span
                aria-hidden="true"
                className={['absolute inset-x-0 top-0 h-0.5', dot].join(' ')}
              />

              <header className="flex items-center justify-between gap-2 border-b border-border/80 bg-card/70 px-2.5 py-1.5">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={['size-2 shrink-0 rounded-full', dot].join(' ')}
                  />
                  <h3 className="truncate text-[11px] font-semibold tracking-[0.1em] text-foreground uppercase">
                    {status.name}
                  </h3>
                  <span className="ms-0.5 rounded-full bg-background px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground ring-1 ring-border">
                    {columnTodos.length}
                  </span>
                </div>

                <span
                  className="shrink-0 text-[11px] font-medium tabular-nums text-muted-foreground"
                  title={lt('{points} story points', { points })}
                >
                  {points} {lt('pts')}
                </span>
              </header>

              <ul
                aria-label={lt('{name} todos', { name: status.name })}
                onDragOver={(event) => {
                  if (!draggingId) return;
                  event.preventDefault();
                  setOverColumn(status.id);
                }}
                onDragLeave={(event) => {
                  if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
                  setOverColumn((current) => (current === status.id ? null : current));
                }}
                onDrop={(event) => handleColumnDrop(event, status.id)}
                className="flex flex-1 flex-col gap-1.5 p-1.5"
              >
                {columnTodos.map((todo, index) => (
                  <SprintBoardCard
                    key={todo.id}
                    todo={todo}
                    isFirst={index === 0}
                    isLast={index === columnTodos.length - 1}
                    dragging={draggingId === todo.id}
                    dropTarget={overId === todo.id && draggingId !== todo.id}
                    canManage={canManage}
                    onOpen={onOpen}
                    onAnalysis={onAnalysis}
                    onMoveTop={(item) => move(item, status.id, 0)}
                    onMoveBottom={(item) => move(item, status.id, columnTodos.length - 1)}
                    onMoveToStatus={changeStatus}
                    onDragStart={(item) => {
                      moveTodo.reset();
                      setDraggingId(item.id);
                      setOverId(null);
                      setOverColumn(status.id);
                    }}
                    onDragEnd={clearDrag}
                    onDragOver={(item) => {
                      if (!draggingId || draggingId === item.id) return;
                      setOverId(item.id);
                      setOverColumn(status.id);
                    }}
                    onDragLeave={(item) => {
                      setOverId((current) => (current === item.id ? null : current));
                    }}
                    onDrop={handleCardDrop}
                  />
                ))}

                {columnTodos.length === 0 ? (
                  <li className="grid min-h-28 flex-1 place-items-center rounded-lg border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
                    {TODO_MESSAGES.emptyColumn}
                  </li>
                ) : null}
              </ul>
            </motion.section>
          );
        })}
      </div>
    </div>
  );
}
