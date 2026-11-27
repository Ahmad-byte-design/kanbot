import { lt } from '../../../i18n';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  Alert,
  Button,
  ConfirmDialog,
  Modal,
  SelectField,
  TextField,
} from '../../../components/ui';
import { zodFieldErrors } from '../../../lib/zod-field-errors';
import { errorMessage } from '../../../services/client';
import type { ImproveTodoResponse, Sprint, Todo } from '../../../types/api';
import { useProjectStatuses } from '../../projects/context/project-statuses-context';
import { statusOptions } from '../../projects/lib/status-meta';
import {
  TODO_LIMITS,
  TODO_MESSAGES,
  TODO_PRIORITY_OPTIONS,
  TODO_STORY_POINT_OPTIONS,
  TODO_TYPE_OPTIONS,
} from '../constants/backlog.constants';
import { useDeleteTodo } from '../hooks/use-delete-todo';
import { useImproveTodo } from '../hooks/use-improve-todo';
import { useUpdateTodo } from '../hooks/use-update-todo';
import { useUpdateTodoStatus } from '../hooks/use-update-todo-status';
import { todoServerErrors } from '../lib/server-errors';
import {
  cleanSubtasks,
  isTodoFormDirty,
  newSubtask,
  selectableSprints,
  sprintOptionLabel,
  toTodoFormValues,
} from '../lib/todo-meta';
import { todoFormSchema } from '../schema/todo.schema';
import type { TodoFormValues } from '../types/todo.types';
import {
  BookIcon,
  CalendarIcon,
  CircleDotIcon,
  FlagIcon,
  PlusIcon,
  SparklesIcon,
  SprintIcon,
  TargetIcon,
  TrashIcon,
} from '../../../assets/icons';
import { toast } from '../../../components/toast';
import { InlineEditField } from './inline-edit-field';
import { RichTextInlineField } from './rich-text-inline-field';
import { TodoResourcesContent } from './todo-resources-content';
import { TypeIcon } from './todo-tags';

interface TodoFormDialogProps {
  projectId: string;
  todo: Todo;
  sprints: Sprint[];
  sprintsPending: boolean;
  /** Group members get a read-only details view with an editable status. */
  canManage?: boolean;
  /** Runs the Improve action once when the dialog opens (card/menu shortcut). */
  autoImprove?: boolean;
  onClose: () => void;
}

/**
 * A metadata control with a small icon in place of the plain field label.
 * The control itself still gets an `aria-label`, so the icon never costs
 * accessibility.
 */
function MetadataField({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="flex items-center gap-1.5 text-xs font-medium text-foreground">
        <span aria-hidden="true" className="text-muted-foreground">
          {icon}
        </span>
        {label}
      </span>
      {children}
    </div>
  );
}

/**
 * BL-3 / BL-8 + BL-7: edit every todo field, move it to another sprint (or
 * back to the backlog), and delete it. Group members only get the status
 * selector; every other field is read-only and saves through the strict
 * status endpoint. Delete and discard confirmations are stacked in a second
 * modal above this one, so the warning is impossible to miss.
 *
 * Title stays an inline paragraph until double-clicked. The description reads as
 * formatted text (Markdown under the hood) and only turns into the Word-style
 * editor on double-click or the pencil button. The metadata column on
 * the right keeps type/status/priority/points/due date/sprint close at hand.
 * "Improve" rewrites the todo through the AI endpoint but never saves on its
 * own: the user reviews the filled fields and presses Save changes.
 */
export function TodoFormDialog({
  projectId,
  todo,
  sprints,
  sprintsPending,
  canManage = true,
  autoImprove = false,
  onClose,
}: TodoFormDialogProps) {
  const updateTodo = useUpdateTodo(projectId);
  const updateStatus = useUpdateTodoStatus(projectId);
  const deleteTodo = useDeleteTodo(projectId);
  const improve = useImproveTodo(todo.id);
  const statuses = useProjectStatuses();
  const statusChoices = statusOptions(statuses);

  const [initialValues] = useState<TodoFormValues>(() => toTodoFormValues(todo));
  const [values, setValues] = useState<TodoFormValues>(initialValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [showResources, setShowResources] = useState(false);
  const [improvement, setImprovement] = useState<ImproveTodoResponse | null>(null);
  const [improveError, setImproveError] = useState<string | null>(null);
  const autoImproveRan = useRef(false);

  const pending = updateTodo.isPending || updateStatus.isPending || deleteTodo.isPending;
  const locked = !canManage;
  const dirty = canManage
    ? isTodoFormDirty(initialValues, values)
    : initialValues.status !== values.status;

  const sprintChoices = selectableSprints(sprints);
  const sprintOptions = [
    { value: '', get label() { return lt('Backlog (no sprint)'); } },
    ...sprintChoices.map((sprint) => ({ value: sprint.id, label: sprintOptionLabel(sprint) })),
  ];

  function updateField(field: keyof TodoFormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function updateSubtask(id: string, patch: { title?: string; done?: boolean }) {
    setValues((current) => ({
      ...current,
      subtasks: current.subtasks.map((subtask) =>
        subtask.id === id ? { ...subtask, ...patch } : subtask,
      ),
    }));
  }

  function addSubtask() {
    setValues((current) => ({ ...current, subtasks: [...current.subtasks, newSubtask()] }));
  }

  function removeSubtask(id: string) {
    setValues((current) => ({
      ...current,
      subtasks: current.subtasks.filter((subtask) => subtask.id !== id),
    }));
  }

  function applyImprovement(result: ImproveTodoResponse) {
    setValues((current) => ({
      ...current,
      title: result.suggestion.title,
      description: result.suggestion.description,
      type: result.suggestion.type,
      priority: result.suggestion.priority,
      storyPoints: result.suggestion.storyPoints ? String(result.suggestion.storyPoints) : '',
    }));
    setErrors({});
    setSubmitError(null);
    setImprovement(result);
  }

  async function handleImprove() {
    setImproveError(null);
    try {
      applyImprovement(await improve.mutateAsync());
    } catch (caught) {
      setImproveError(errorMessage(caught));
    }
  }

  useEffect(() => {
    if (!autoImprove || autoImproveRan.current || !canManage) return;
    autoImproveRan.current = true;
    improve.mutateAsync().then(applyImprovement, (caught: unknown) => {
      setImproveError(errorMessage(caught));
    });
    // The shortcut fires once per mounted dialog; the mutation object is stable enough here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoImprove, canManage]);

  function requestClose() {
    if (pending) return;

    if (confirmingDelete) {
      setConfirmingDelete(false);
      return;
    }

    if (dirty) {
      setConfirmingDiscard(true);
      return;
    }

    onClose();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    if (!canManage) {
      if (!dirty) {
        onClose();
        return;
      }

      try {
        await updateStatus.mutateAsync({ todo, status: values.status });
        onClose();
      } catch (caught) {
        setSubmitError(errorMessage(caught));
      }
      return;
    }

    const parsed = todoFormSchema.safeParse({
      ...values,
      subtasks: cleanSubtasks(values.subtasks),
    });
    if (!parsed.success) {
      setErrors(zodFieldErrors(parsed.error));
      return;
    }

    try {
      await updateTodo.mutateAsync({ todoId: todo.id, changes: parsed.data });
      onClose();
    } catch (caught) {
      const fields = todoServerErrors(caught);
      setErrors(fields);
      if (Object.keys(fields).length === 0) setSubmitError(errorMessage(caught));
    }
  }

  async function handleDelete() {
    setDeleteError(null);

    try {
      await deleteTodo.mutateAsync(todo.id);
      toast.success(`${todo.key} · ${TODO_MESSAGES.deleteSuccess}`);
      onClose();
    } catch (caught) {
      setDeleteError(errorMessage(caught));
    }
  }

  return (
    <>
      <Modal
        open
        onClose={requestClose}
      size="lg"
      title={canManage ? lt('{key} · Edit todo', { key: todo.key }) : lt('{key} · Todo details', { key: todo.key })}
      description={
        canManage
          ? lt("Every change saves to this project. Moving the sprint also moves the todo's list position.")
          : lt('As a group member you can view every field and change only the status.')
      }
      footer={
        <>
          {canManage ? (
            <Button
              type="button"
              variant="ghost"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive sm:me-auto"
              onClick={() => {
                setConfirmingDiscard(false);
                setConfirmingDelete(true);
              }}
              disabled={pending}
            >
              <TrashIcon width={15} height={15} />
              {lt('Delete')}
            </Button>
          ) : null}
          <Button type="button" variant="ghost" onClick={requestClose} disabled={pending}>
            {lt('Cancel')}
          </Button>
          <Button
            type="submit"
            form={`todo-form-${todo.id}`}
            loading={canManage ? updateTodo.isPending : updateStatus.isPending}
            disabled={deleteTodo.isPending || !dirty}
          >
            {canManage ? lt('Save changes') : lt('Update status')}
          </Button>
        </>
      }
    >
      <form
        id={`todo-form-${todo.id}`}
        className="flex flex-col gap-5"
        onSubmit={handleSubmit}
        noValidate
      >
        {submitError ? <Alert variant="error" message={submitError} /> : null}

        {canManage ? (
          <section
            aria-label={lt('Improve with AI')}
            className="rounded-lg border border-primary/30 bg-primary/5 p-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <SparklesIcon width={14} height={14} />
                  {lt('Improve with AI')}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                  {lt('Analyzes this todo against the project and rewrites the title, description, type, priority and estimate. Nothing is saved until you press Save changes.')}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleImprove()}
                loading={improve.isPending}
                disabled={pending || locked}
              >
                <SparklesIcon width={14} height={14} />
                {lt('Improve')}
              </Button>
            </div>
            {improveError ? (
              <div className="mt-2">
                <Alert variant="error" message={improveError} onClose={() => setImproveError(null)} />
              </div>
            ) : null}
            {improvement ? (
              <div className="mt-2 rounded-md border border-border bg-background/70 px-2.5 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {improvement.source === 'mock'
                    ? lt('Rule-based suggestion applied — not saved yet')
                    : lt('AI suggestion applied — not saved yet')}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-foreground">
                  {improvement.reasoning}
                </p>
              </div>
            ) : null}
          </section>
        ) : null}

        <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-1 flex-col gap-5">
            <section aria-label={lt('Todo content')} className="flex flex-col gap-4">
              <div>
                <InlineEditField
                  label={lt('Title')}
                  value={values.title}
                  onChange={(value) => updateField('title', value)}
                  placeholder={lt('What needs to happen?')}
                  maxLength={TODO_LIMITS.titleMax}
                  disabled={pending || locked}
                  displayClassName="font-display text-lg font-semibold leading-snug text-foreground"
                  inputClassName="font-display"
                />
                {errors.title ? (
                  <p className="mt-1 text-[11px] text-error">{errors.title}</p>
                ) : null}
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-foreground">{lt('Description')}</span>
                  <span className="text-[11px] text-muted-foreground">
                    {values.description.length}/{TODO_LIMITS.descriptionMax}
                  </span>
                </div>
                <RichTextInlineField
                  id={`todo-description-${todo.id}`}
                  label={lt('Description')}
                  value={values.description}
                  onChange={(value) => updateField('description', value)}
                  placeholder={lt('Context, acceptance notes, links…')}
                  maxLength={TODO_LIMITS.descriptionMax}
                  disabled={pending || locked}
                />
                {errors.description ? (
                  <p className="mt-1 text-[11px] text-error">{errors.description}</p>
                ) : null}
              </div>
            </section>

            <TextField
              label={lt('Labels')}
              value={values.labels}
              onChange={(value) => updateField('labels', value)}
              placeholder={lt('design, auth, quick-win')}
              error={errors.labels}
              helperText={lt('Comma-separated, up to {max} labels of {labelMax} characters.', { max: TODO_LIMITS.labelsMax, labelMax: TODO_LIMITS.labelMax })}
              disabled={pending || locked}
              autoComplete="off"
            />

        <section
          aria-label={TODO_MESSAGES.subtasksTitle}
          className="rounded-lg border border-border bg-muted/30 p-3"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">
                {TODO_MESSAGES.subtasksTitle}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                {TODO_MESSAGES.subtasksHint}
              </p>
            </div>
            {canManage ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={addSubtask}
                disabled={pending || values.subtasks.length >= 50}
              >
                <PlusIcon width={14} height={14} />
                {TODO_MESSAGES.addSubtask}
              </Button>
            ) : null}
          </div>

          {values.subtasks.length === 0 ? (
            <p className="mt-3 rounded-md border border-dashed border-border px-3 py-3 text-center text-xs text-muted-foreground">
              {lt('No subtasks yet.')}
            </p>
          ) : (
            <ul className="mt-3 flex flex-col gap-1.5">
              {values.subtasks.map((subtask, index) => (
                <li key={subtask.id} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={subtask.done}
                    onChange={(event) =>
                      updateSubtask(subtask.id, { done: event.target.checked })
                    }
                    disabled={pending || locked}
                    aria-label={lt('Mark subtask {n} done', { n: index + 1 })}
                    className="size-4 shrink-0 accent-[var(--primary)]"
                  />
                  <input
                    type="text"
                    value={subtask.title}
                    onChange={(event) =>
                      updateSubtask(subtask.id, { title: event.target.value })
                    }
                    placeholder={TODO_MESSAGES.subtaskPlaceholder}
                    aria-label={lt('Subtask {n}', { n: index + 1 })}
                    disabled={pending || locked}
                    maxLength={TODO_LIMITS.titleMax}
                    className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-2.5 text-[13px] text-foreground outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30 disabled:opacity-60"
                  />
                  {canManage ? (
                    <button
                      type="button"
                      onClick={() => removeSubtask(subtask.id)}
                      aria-label={`${TODO_MESSAGES.removeSubtask} ${index + 1}`}
                      title={TODO_MESSAGES.removeSubtask}
                      disabled={pending}
                      className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
                    >
                      <TrashIcon width={14} height={14} />
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          aria-label={lt('Learning resources')}
          className="rounded-lg border border-border bg-muted/30 p-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">{lt('Learning resources')}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                {lt("Articles, docs and repos about this todo's topic, matched from its saved title, description and labels.")}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant={showResources ? 'ghost' : 'outline'}
              aria-expanded={showResources}
              aria-controls={`todo-resources-${todo.id}`}
              onClick={() => setShowResources((value) => !value)}
            >
              <BookIcon width={14} height={14} />
              {showResources ? lt('Hide resources') : lt('Find resources')}
            </Button>
          </div>

          {showResources ? (
            <div id={`todo-resources-${todo.id}`} className="mt-3 border-t border-border pt-3">
              <TodoResourcesContent todoId={todo.id} />
            </div>
          ) : null}
        </section>
          </div>

          <aside
            aria-label={lt('Todo metadata')}
            className="flex w-full shrink-0 flex-col gap-4 rounded-lg border border-border bg-muted/20 p-3 lg:w-72"
          >
            <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {lt('Details')}
            </p>

            <MetadataField icon={<TypeIcon type={values.type} size={13} />} label={lt('Type')}>
              <SelectField
                value={values.type}
                onChange={(value) => updateField('type', value)}
                options={TODO_TYPE_OPTIONS}
                error={errors.type}
                aria-label={lt('Type')}
                disabled={pending || locked}
              />
            </MetadataField>

            <MetadataField icon={<CircleDotIcon width={13} height={13} />} label={lt('Status')}>
              <SelectField
                value={values.status}
                onChange={(value) => updateField('status', value)}
                options={statusChoices}
                error={errors.status}
                aria-label={lt('Status')}
                disabled={pending}
              />
            </MetadataField>

            <MetadataField icon={<FlagIcon width={13} height={13} />} label={lt('Priority')}>
              <SelectField
                value={values.priority}
                onChange={(value) => updateField('priority', value)}
                options={TODO_PRIORITY_OPTIONS}
                error={errors.priority}
                aria-label={lt('Priority')}
                disabled={pending || locked}
              />
            </MetadataField>

            <MetadataField icon={<TargetIcon width={13} height={13} />} label={lt('Story points')}>
              <SelectField
                value={values.storyPoints}
                onChange={(value) => updateField('storyPoints', value)}
                options={TODO_STORY_POINT_OPTIONS}
                error={errors.storyPoints}
                aria-label={lt('Story points')}
                disabled={pending || locked}
              />
            </MetadataField>

            <MetadataField icon={<CalendarIcon width={13} height={13} />} label={lt('Due date')}>
              <TextField
                type="date"
                value={values.dueDate}
                onChange={(value) => updateField('dueDate', value)}
                error={errors.dueDate}
                aria-label={lt('Due date')}
                disabled={pending || locked}
              />
            </MetadataField>

            <MetadataField icon={<SprintIcon width={13} height={13} />} label={lt('Sprint')}>
              <SelectField
                value={values.sprintId}
                onChange={(value) => updateField('sprintId', value)}
                options={sprintOptions}
                error={errors.sprintId}
                helperText={
                  sprintsPending
                    ? lt('Loading sprints…')
                    : sprintChoices.length === 0
                      ? lt('No planned or active sprints yet.')
                      : TODO_MESSAGES.keyHintEdit
                }
                aria-label={lt('Sprint')}
                disabled={pending || sprintsPending || locked}
              />
            </MetadataField>
          </aside>
        </div>
      </form>
      </Modal>

      <ConfirmDialog
        open={confirmingDiscard}
        layer={1}
        destructive
        onClose={() => setConfirmingDiscard(false)}
        onConfirm={onClose}
        title={lt('Discard unsaved changes?')}
        description={lt('Your edits to {key} have not been saved.', { key: todo.key })}
        confirmLabel={lt('Discard changes')}
        cancelLabel={lt('Keep editing')}
      />

      <ConfirmDialog
        open={confirmingDelete}
        layer={1}
        destructive
        onClose={() => {
          if (!deleteTodo.isPending) setConfirmingDelete(false);
        }}
        onConfirm={() => void handleDelete()}
        title={lt('Delete {key}?', { key: todo.key })}
        description={`“${todo.title}” — ${TODO_MESSAGES.deleteWarning}`}
        confirmLabel={lt('Delete todo')}
        cancelLabel={lt('Keep todo')}
        loading={deleteTodo.isPending}
        error={deleteError}
      />
    </>
  );
}
