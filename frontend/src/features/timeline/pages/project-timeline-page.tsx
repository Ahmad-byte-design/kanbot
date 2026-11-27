import { lt } from '../../../i18n';
import { motion } from 'framer-motion';
import { useState } from 'react';
import { useParams } from 'react-router';
import { Button } from '../../../components/ui';
import { ApiError, errorMessage } from '../../../services/client';
import type { Todo } from '../../../types/api';
import {
  ProjectErrorState,
  ProjectShell,
  ProjectWorkspaceHeader,
  ProjectWorkspaceSkeleton,
  projectToneClass,
  useProject,
} from '../../projects';
import { useProjectTodos, useSprints } from '../../sprints';
import { sprintTimelineRows } from '../lib/timeline';
import { TodoFormDialog } from '../../backlog/components/todo-form-dialog';
import { TimelineChart } from '../components/timeline-chart';
import { TimelineEmptyState } from '../components/timeline-empty-state';
import { TimelineSkeleton } from '../components/timeline-skeleton';
import { UndatedSprints } from '../components/undated-sprints';
import { useTranslation } from '../../../i18n';

/**
 * The project timeline: a Gantt of every dated sprint plus the due dates of the
 * todos inside them. It reads the sprint list and project todos the backlog and
 * board already cache, so opening it costs no new endpoints.
 */
export function ProjectTimelinePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { t } = useTranslation();
  const { data: project, isPending, error, refetch } = useProject(projectId);
  const sprints = useSprints(projectId);
  const todos = useProjectTodos(projectId);
  const [editingTodo, setEditingTodo] = useState<Todo | null>(null);

  if (isPending) return <ProjectWorkspaceSkeleton />;

  if (!project) {
    const notFound = error instanceof ApiError && error.status === 404;
    return (
      <ProjectErrorState
        notFound={notFound}
        message={errorMessage(error, lt('The project could not be loaded.'))}
        onRetry={() => void refetch()}
      />
    );
  }

  const sprintList = sprints.data ?? [];
  const todoList = todos.data ?? [];
  const datedRows = sprintTimelineRows(sprintList);
  const datedIds = new Set(datedRows.map((row) => row.sprint.id));
  const undated = sprintList.filter((sprint) => !datedIds.has(sprint.id));
  const hasDates = datedRows.length > 0 || todoList.some((todo) => Boolean(todo.dueDate));
  const timelineError = sprints.error ?? todos.error;
  const loading = sprints.isPending || todos.isPending;

  return (
    <ProjectShell project={project}>
      <div className={projectToneClass(project.id)}>
        <ProjectWorkspaceHeader project={project} showActiveSprint />

        <motion.main
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="px-3 py-4 sm:px-5"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-xl font-semibold tracking-tight text-foreground">
                {t('timeline.title')}
              </h2>
              <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-muted-foreground">
                {t('timeline.description')}
              </p>
            </div>
          </div>

          {loading ? (
            <TimelineSkeleton />
          ) : timelineError ? (
            <div className="mt-4 rounded-lg border border-border bg-card px-6 py-8 text-center">
              <h3 className="font-display text-lg font-semibold text-foreground">
                {t('timeline.loadErrorTitle')}
              </h3>
              <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
                {errorMessage(timelineError)}
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-5"
                onClick={() => {
                  void sprints.refetch();
                  void todos.refetch();
                }}
              >
                Try again
              </Button>
            </div>
          ) : !hasDates ? (
            <TimelineEmptyState projectId={project.id} />
          ) : (
            <>
              <TimelineChart
                projectId={project.id}
                sprints={sprintList}
                todos={todoList}
                onOpenTodo={setEditingTodo}
              />
              {undated.length > 0 ? (
                <UndatedSprints projectId={project.id} sprints={undated} />
              ) : null}
            </>
          )}
        </motion.main>
      </div>

      {editingTodo ? (
        <TodoFormDialog
          key={editingTodo.id}
          projectId={project.id}
          todo={editingTodo}
          sprints={sprintList}
          sprintsPending={sprints.isPending}
          onClose={() => setEditingTodo(null)}
        />
      ) : null}
    </ProjectShell>
  );
}
