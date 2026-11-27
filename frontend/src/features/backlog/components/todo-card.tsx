import { lt } from '../../../i18n';
import type { DragEvent } from 'react';
import type { Sprint, Todo, TodoStatus } from '../../../types/api';
import { useProjectStatuses } from '../../projects/context/project-statuses-context';
import { statusById } from '../../projects/lib/status-meta';
import { formatDueDate, isOverdue } from '../lib/todo-meta';
import { markdownToPlainText } from '../../../lib/rich-text';
import { CalendarIcon, GripIcon, SparklesIcon } from '../../../assets/icons';
import { TodoCardMenu } from './todo-card-menu';
import {
  LabelChip,
  PointsBadge,
  PriorityTag,
  StatusTag,
  TypeIcon,
  TypeTag,
} from './todo-tags';

interface TodoCardProps {
  todo: Todo;
  sprints: Sprint[];
  canReorder: boolean;
  reorderHint: string;
  /** False for group members: only the status change remains. */
  canManage?: boolean;
  isFirst: boolean;
  isLast: boolean;
  dragging: boolean;
  dropTarget: boolean;
  onOpen: (todo: Todo) => void;
  onImprove: (todo: Todo) => void;
  onAnalysis: (todo: Todo) => void;
  onDelete: (todo: Todo) => void;
  onMoveTop: (todo: Todo) => void;
  onMoveBottom: (todo: Todo) => void;
  onMoveToStatus: (todo: Todo, status: TodoStatus) => void;
  onMoveToSprint: (todo: Todo, sprintId: string) => void;
  onDragStart: (todo: Todo) => void;
  onDragEnd: () => void;
  onDragOver: (todo: Todo) => void;
  onDragLeave: (todo: Todo) => void;
  onDrop: (todo: Todo) => void;
}

/**
 * BL-1 / BL-5: one backlog row. Details read on the left (title, description,
 * labels) while the right edge carries the metadata at a glance: status,
 * points, type and priority. The grip stays the drag affordance.
 */
export function TodoCard({
  todo,
  sprints,
  canReorder,
  reorderHint,
  canManage = true,
  isFirst,
  isLast,
  dragging,
  dropTarget,
  onOpen,
  onImprove,
  onAnalysis,
  onDelete,
  onMoveTop,
  onMoveBottom,
  onMoveToStatus,
  onMoveToSprint,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
}: TodoCardProps) {
  const statuses = useProjectStatuses();
  const done = statusById(statuses, todo.status)?.done ?? false;
  const overdue = todo.dueDate ? isOverdue(todo.dueDate) : false;
  const visibleLabels = todo.labels.slice(0, 3);
  const extraLabels = todo.labels.length - visibleLabels.length;
  const hasDetails = Boolean(todo.dueDate) || visibleLabels.length > 0;
  const descriptionPreview = markdownToPlainText(todo.description);

  function handleDrop(event: DragEvent<HTMLLIElement>) {
    if (!canReorder) return;
    event.preventDefault();
    event.stopPropagation();
    onDrop(todo);
  }

  return (
    <li
      onDragOver={(event) => {
        if (!canReorder) return;
        event.preventDefault();
        event.stopPropagation();
        onDragOver(todo);
      }}
      onDragLeave={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        onDragLeave(todo);
      }}
      onDrop={handleDrop}
      className={[
        'group relative flex items-start gap-2 rounded-lg border bg-card p-2 shadow-[0_1px_1px_rgba(9,30,66,0.06)] transition-[border-color,box-shadow,opacity] duration-150 sm:p-2.5',
        dragging ? 'opacity-40' : '',
        dropTarget
          ? 'border-primary ring-2 ring-primary/20'
          : 'border-border hover:border-ring/50 hover:shadow-[0_3px_10px_-6px_rgba(9,30,66,0.3)]',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {dropTarget ? (
        <span
          className="pointer-events-none absolute inset-x-2 -top-px h-0.5 rounded-full bg-primary"
          aria-hidden="true"
        />
      ) : null}

      <button
        type="button"
        draggable={canReorder}
        disabled={!canReorder}
        aria-label={
          canReorder
            ? canManage
              ? lt('Reorder {key}', { key: todo.key })
              : lt('Change status of {key} by dragging', { key: todo.key })
            : lt('{key} cannot be reordered right now', { key: todo.key })
        }
        title={canReorder ? lt('Drag to reorder') : reorderHint}
        onDragStart={(event) => {
          if (!canReorder) return;
          event.dataTransfer?.setData('text/plain', todo.id);
          if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
          onDragStart(todo);
        }}
        onDragEnd={onDragEnd}
        className={[
          'mt-0.5 grid size-6 shrink-0 place-items-center rounded text-muted-foreground/60 outline-none transition-colors',
          canReorder
            ? 'cursor-grab hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing'
            : 'cursor-not-allowed opacity-40',
        ].join(' ')}
      >
        <GripIcon width={14} height={14} />
      </button>

      {/* Main details: title, description and checklist. */}
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => onOpen(todo)}
          aria-label={todo.title}
          className="block w-full rounded-sm text-start outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <span aria-hidden="true" className="shrink-0">
              <TypeIcon type={todo.type} size={13} />
            </span>
            <span className="shrink-0 font-mono text-[11px] font-semibold tracking-[0.04em] text-muted-foreground">
              {todo.key}
            </span>
            <span
              className={[
                'min-w-0 truncate text-[13px] font-medium text-foreground',
                done ? 'text-muted-foreground line-through' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {todo.title}
            </span>
          </span>

          {descriptionPreview ? (
            <span className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
              {descriptionPreview}
            </span>
          ) : null}
        </button>

        {hasDetails ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {visibleLabels.map((label) => (
              <LabelChip key={label} label={label} />
            ))}
            {extraLabels > 0 ? (
              <span className="text-[11px] text-muted-foreground">+{extraLabels}</span>
            ) : null}
            {todo.dueDate ? (
              <span
                className={[
                  'inline-flex items-center gap-1 text-[11px]',
                  overdue ? 'font-medium text-destructive' : 'text-muted-foreground',
                ].join(' ')}
                title={overdue ? lt('Overdue') : lt('Due date')}
              >
                <CalendarIcon width={12} height={12} />
                {formatDueDate(todo.dueDate)}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Metadata: status and points lead, then type/priority and the menu. */}
      <div className="flex shrink-0 flex-col items-end gap-1">
        <div className="flex items-center gap-1">
          <StatusTag status={todo.status} />
          <PointsBadge points={todo.storyPoints} />
          {canManage ? (
            <button
              type="button"
              onClick={() => onImprove(todo)}
              aria-label={lt('Improve {key} with AI', { key: todo.key })}
              title={lt('Improve with AI')}
              className="grid size-6 place-items-center rounded text-muted-foreground outline-none transition-colors hover:bg-primary/10 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
            >
              <SparklesIcon width={13} height={13} />
            </button>
          ) : null}
          <TodoCardMenu
            todo={todo}
            sprints={sprints}
            canReorder={canReorder}
            reorderHint={reorderHint}
            canManage={canManage}
            isFirst={isFirst}
            isLast={isLast}
            onOpen={onOpen}
            onImprove={onImprove}
            onAnalysis={onAnalysis}
            onMoveTop={onMoveTop}
            onMoveBottom={onMoveBottom}
            onMoveToStatus={onMoveToStatus}
            onMoveToSprint={onMoveToSprint}
            onDelete={onDelete}
          />
        </div>
        <div className="hidden items-center gap-1 sm:flex">
          <TypeTag type={todo.type} />
          <PriorityTag priority={todo.priority} />
        </div>
      </div>
      
    </li>
  );
}
