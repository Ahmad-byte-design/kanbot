import { lt } from '../../../i18n';
import { useState, type FormEvent } from 'react';
import { Alert, Button, Modal, TextField } from '../../../components/ui';
import { errorMessage, fieldErrors } from '../../../services/client';
import { useAddProjectMember } from '../hooks/use-add-project-member';

interface AddProjectMemberDialogProps {
  projectId: string;
  projectName: string;
  onClose: () => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Invite an existing Kanbot account to a project (and its backing group). */
export function AddProjectMemberDialog({
  projectId,
  projectName,
  onClose,
}: AddProjectMemberDialogProps) {
  const addMember = useAddProjectMember(projectId);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);

    const value = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(value)) {
      setError(lt('Enter a valid email address.'));
      return;
    }

    setError(null);
    try {
      await addMember.mutateAsync(value);
      onClose();
    } catch (caught) {
      const details = fieldErrors(caught);
      if (details.email) setError(details.email);
      else setSubmitError(errorMessage(caught));
    }
  }

  return (
    <Modal
      open
      onClose={addMember.isPending ? () => {} : onClose}
      title={lt('Add a member')}
      description={lt('The account must already exist. The new member gets access to “{name}” immediately.', { name: projectName })}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose} disabled={addMember.isPending}>
            {lt('Cancel')}
          </Button>
          <Button type="submit" form="add-project-member-form" loading={addMember.isPending}>
            {lt('Add member')}
          </Button>
        </>
      }
    >
      <form
        id="add-project-member-form"
        className="flex flex-col gap-4"
        onSubmit={handleSubmit}
        noValidate
      >
        {submitError ? <Alert variant="error" message={submitError} /> : null}

        <TextField
          label={lt('Email address')}
          type="email"
          value={email}
          onChange={(value) => {
            setEmail(value);
            if (error) setError(null);
          }}
          placeholder={lt('teammate@example.com')}
          error={error ?? undefined}
          helperText={lt('They can sign in with their existing Kanbot account.')}
          disabled={addMember.isPending}
          data-autofocus
          autoComplete="email"
        />
      </form>
    </Modal>
  );
}
