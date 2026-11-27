import { lt } from '../../i18n';
import { Alert } from './alert';
import { Button } from './button';
import { Modal } from './modal';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  loading?: boolean;
  error?: string | null;
  destructive?: boolean;
  /** Stack the confirmation above an already-open dialog. */
  layer?: number;
}

/** A small confirmation dialog for irreversible actions. */
export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel = lt('Cancel'),
  loading = false,
  error,
  destructive = false,
  layer = 0,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      layer={layer}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onClose} data-autofocus>
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={destructive ? 'destructive' : 'primary'}
            loading={loading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {error ? <Alert variant="error" message={error} /> : null}
    </Modal>
  );
}
