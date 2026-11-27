import { lt } from '../../../i18n';
import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { Button } from '../../../components/ui';
import { canManageProject } from '../lib/project-access';
import type { ProjectListItem } from '../types/projects.types';
import { AddProjectMemberDialog } from './add-project-member-dialog';

interface AddProjectMemberButtonProps {
  project: ProjectListItem;
  /** Icon-only style for dense project cards. */
  iconOnly?: boolean;
}

/**
 * Per-project sharing action. Only the project/group owner can invite, so the
 * button renders nothing for members. The server enforces the same rule.
 */
export function AddProjectMemberButton({ project, iconOnly = false }: AddProjectMemberButtonProps) {
  const [open, setOpen] = useState(false);
  if (!canManageProject(project)) return null;

  return (
    <>
      {iconOnly ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={lt('Add a member to {name}', { name: project.name })}
          title={lt('Add member')}
          className="grid size-7 cursor-pointer place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <UserPlus width={14} height={14} />
        </button>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 cursor-pointer gap-1.5 px-2.5"
          onClick={() => setOpen(true)}
          aria-label={lt('Add a member to {name}', { name: project.name })}
        >
          <UserPlus width={14} height={14} />
          <span className="hidden md:inline">{lt('Add member')}</span>
        </Button>
      )}

      {open ? (
        <AddProjectMemberDialog
          projectId={project.id}
          projectName={project.name}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}
