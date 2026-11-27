import { useState } from 'react';
import { useParams } from 'react-router';
import { Alert, Button, Modal } from '../../../components/ui';
import { errorMessage } from '../../../services/client';
import { useTranslation } from '../../../i18n';
import type { GroupMember } from '../../../types/api';
import { MembersIcon, PlusIcon, TrashIcon } from '../../../assets/icons';
import { useAuthSession } from '../../auth/hooks/use-auth';
import { AddProjectMemberDialog } from '../components/add-project-member-dialog';
import { ProjectErrorState } from '../components/project-error-state';
import { ProjectShell } from '../components/project-shell';
import { ProjectWorkspaceHeader } from '../components/project-workspace-header';
import { ProjectWorkspaceSkeleton } from '../components/projects-skeleton';
import { useProject } from '../hooks/use-project';
import { useProjectMembers } from '../hooks/use-project-members';
import { useRemoveProjectMember } from '../hooks/use-remove-project-member';
import { canManageProject } from '../lib/project-access';
import { projectToneClass } from '../lib/project-tone';

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

/** `/projects/:projectId/members` — review the roster, invite and remove people. */
export function ProjectMembersPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { t, locale } = useTranslation();
  const { user } = useAuthSession();
  const { data: project, isPending, error, refetch } = useProject(projectId);
  const membersQuery = useProjectMembers(project?.id);
  const removeMember = useRemoveProjectMember(projectId ?? '');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [removing, setRemoving] = useState<GroupMember | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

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
  const members = membersQuery.data ?? [];

  async function confirmRemove() {
    if (!removing) return;
    setActionError(null);
    try {
      await removeMember.mutateAsync(removing.userId);
      setRemoving(null);
    } catch (caught) {
      setActionError(errorMessage(caught));
    }
  }

  return (
    <ProjectShell project={project}>
      <div className={projectToneClass(project.id)}>
        <ProjectWorkspaceHeader project={project} />

        <main className="mx-auto max-w-3xl px-3 py-6 sm:px-5">
          <header className="flex max-w-2xl flex-wrap items-start justify-between gap-3">
            <div>
              {/* <p className="text-[11px] font-semibold tracking-[0.14em] text-primary uppercase">
                {PROJECT_ROUTES.members(project.id)}
              </p> */}
              <h1 className="mt-1 flex items-center gap-2 font-display text-2xl font-semibold tracking-tight text-foreground">
                <MembersIcon width={22} height={22} className="text-primary" />
                {t('members.title')}
              </h1>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                {t('members.description')}
              </p>
            </div>
            {canManage ? (
              <Button type="button" size="sm" onClick={() => setInviteOpen(true)}>
                <PlusIcon width={15} height={15} />
                {t('members.add')}
              </Button>
            ) : null}
          </header>

          {actionError ? (
            <div className="mt-4">
              <Alert variant="error" message={actionError} onClose={() => setActionError(null)} />
            </div>
          ) : null}

          {membersQuery.isPending ? (
            <p className="mt-6 text-sm text-muted-foreground">{t('common.loading')}</p>
          ) : membersQuery.isError ? (
            <div className="mt-4">
              <Alert
                variant="error"
                message={errorMessage(membersQuery.error, t('members.loadError'))}
              />
            </div>
          ) : members.length === 0 ? (
            <p className="mt-6 text-sm text-muted-foreground">{t('members.empty')}</p>
          ) : (
            <ul className="mt-5 flex flex-col gap-2">
              {members.map((member) => {
                const isOwner = member.role === 'owner';
                const isYou = member.userId === user?.id;
                const joined = new Intl.DateTimeFormat(
                  locale === 'en' ? 'en-GB' : locale,
                  { day: 'numeric', month: 'short', year: 'numeric' },
                ).format(new Date(member.addedAt));

                return (
                  <li
                    key={member.userId}
                    className="flex items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5 shadow-[0_1px_1px_rgba(9,30,66,0.06)]"
                  >
                    <span
                      aria-hidden="true"
                      className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary"
                    >
                      {initials(member.name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-1.5 truncate text-sm font-medium text-foreground">
                        {member.name}
                        {isYou ? (
                          <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                            {t('members.you')}
                          </span>
                        ) : null}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">{member.email}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {t('members.joined', { date: joined })}
                      </p>
                    </div>
                    <span
                      className={[
                        'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold',
                        isOwner
                          ? 'bg-primary/10 text-primary'
                          : 'bg-muted text-muted-foreground',
                      ].join(' ')}
                    >
                      {isOwner ? t('members.owner') : t('members.member')}
                    </span>
                    {canManage && !isOwner ? (
                      <button
                        type="button"
                        aria-label={`${t('members.remove')}: ${member.name}`}
                        title={t('members.remove')}
                        onClick={() => {
                          setActionError(null);
                          setRemoving(member);
                        }}
                        className="grid size-7 shrink-0 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <TrashIcon width={14} height={14} />
                      </button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}

          <p className="mt-6 border-t border-border pt-4 text-xs text-muted-foreground">
            {canManage ? t('members.ownerHint') : t('members.manageHint')}
          </p>
        </main>
      </div>

      {inviteOpen ? (
        <AddProjectMemberDialog
          projectId={project.id}
          projectName={project.name}
          onClose={() => setInviteOpen(false)}
        />
      ) : null}

      {removing ? (
        <Modal
          open
          onClose={() => {
            if (!removeMember.isPending) setRemoving(null);
          }}
          title={t('members.removeTitle', { name: removing.name })}
          description={t('members.removeWarning')}
          size="sm"
          footer={
            <>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setRemoving(null)}
                disabled={removeMember.isPending}
              >
                {t('common.cancel')}
              </Button>
              <Button
                type="button"
                variant="destructive"
                loading={removeMember.isPending}
                onClick={() => void confirmRemove()}
              >
                {t('members.remove')}
              </Button>
            </>
          }
        >
          {actionError ? <Alert variant="error" message={actionError} /> : null}
        </Modal>
      ) : null}
    </ProjectShell>
  );
}
