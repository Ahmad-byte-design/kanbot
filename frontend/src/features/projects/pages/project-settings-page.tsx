import { useState } from 'react';
import { useParams } from 'react-router';
import { Button } from '../../../components/ui';
import { errorMessage } from '../../../services/client';
import { useTranslation } from '../../../i18n';
import { PencilIcon, SettingsIcon, TrashIcon } from '../../../assets/icons';
import { DeleteProjectDialog } from '../components/delete-project-dialog';
import { ProjectErrorState } from '../components/project-error-state';
import { ProjectFormDialog } from '../components/project-form-dialog';
import { ProjectShell } from '../components/project-shell';
import { ProjectWorkspaceHeader } from '../components/project-workspace-header';
import { ProjectWorkspaceSkeleton } from '../components/projects-skeleton';
import { useProject } from '../hooks/use-project';
import { canManageProject } from '../lib/project-access';
import { projectToneClass } from '../lib/project-tone';

/** `/projects/:projectId/settings` — project details and destructive actions. */
export function ProjectSettingsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { t } = useTranslation();
  const { data: project, isPending, error, refetch } = useProject(projectId);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (isPending) return <ProjectWorkspaceSkeleton />;

  if (!project) {
    return (
      <ProjectErrorState
        notFound={false}
        message={errorMessage(error, t('members.loadError'))}
        onRetry={() => void refetch()}
      />
    );
  }

  const canManage = canManageProject(project);

  return (
    <ProjectShell project={project}>
      <div className={projectToneClass(project.id)}>
        <ProjectWorkspaceHeader project={project} />

        <main className="mx-auto max-w-3xl px-3 py-6 sm:px-5">
          <header className="max-w-2xl">
            {/* <p className="text-[11px] font-semibold tracking-[0.14em] text-primary uppercase">
              {PROJECT_ROUTES.settings(project.id)}
            </p> */}
            <h1 className="mt-1 flex items-center gap-2 font-display text-2xl font-semibold tracking-tight text-foreground">
              <SettingsIcon width={22} height={22} className="text-primary" />
              {t('settings.title')}
            </h1>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
              {t('settings.description')}
            </p>
          </header>

          <section className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3.5 shadow-[0_1px_1px_rgba(9,30,66,0.06)]">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-foreground">{t('settings.detailsTitle')}</h2>
              <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                {t('settings.detailsDescription')}
              </p>
            </div>
            <Button type="button" size="sm" onClick={() => setEditOpen(true)}>
              <PencilIcon width={14} height={14} />
              {t('settings.edit')}
            </Button>
          </section>

          {canManage ? (
            <section className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/35 bg-destructive/5 px-4 py-3.5">
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-destructive">
                  {t('settings.dangerTitle')}
                </h2>
                <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                  {t('settings.dangerDescription')}
                </p>
              </div>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => setDeleteOpen(true)}
              >
                <TrashIcon width={14} height={14} />
                {t('settings.delete')}
              </Button>
            </section>
          ) : (
            <p className="mt-6 border-t border-border pt-4 text-xs text-muted-foreground">
              {t('settings.manageHint')}
            </p>
          )}
        </main>
      </div>

      {editOpen ? (
        <ProjectFormDialog mode="edit" project={project} onClose={() => setEditOpen(false)} />
      ) : null}

      {deleteOpen ? (
        <DeleteProjectDialog project={project} onClose={() => setDeleteOpen(false)} />
      ) : null}
    </ProjectShell>
  );
}
