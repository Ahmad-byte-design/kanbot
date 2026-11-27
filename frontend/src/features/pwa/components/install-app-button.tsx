import { useState } from 'react';
import { Download } from 'lucide-react';
import { Button, Modal } from '../../../components/ui';
import { useTranslation } from '../../../i18n';
import { useInstallPrompt } from '../hooks/use-install-prompt';

interface InstallAppButtonProps {
  /** Icon-only button for dense toolbars. */
  compact?: boolean;
  className?: string;
}

/**
 * Uses the browser's native install prompt where available. iOS Safari does
 * not implement `beforeinstallprompt`, so the same button opens the manual
 * "Add to Home Screen" directions instead.
 */
export function InstallAppButton({ compact = false, className }: InstallAppButtonProps) {
  const { t } = useTranslation();
  const { canInstall, installed, isIos, isInstalling, install } = useInstallPrompt();
  const [iosOpen, setIosOpen] = useState(false);

  // Unsupported browsers (for example Firefox desktop) get no button at all.
  if (installed || (!canInstall && !isIos)) return null;

  const label = t('pwa.install');

  async function handleClick() {
    if (canInstall) {
      await install();
      return;
    }
    setIosOpen(true);
  }

  const iosDialog = (
    <Modal
      open={iosOpen}
      onClose={() => setIosOpen(false)}
      title={t('pwa.iosTitle')}
      description={t('pwa.installHint')}
      size="sm"
      footer={
        <Button type="button" size="sm" onClick={() => setIosOpen(false)}>
          {t('pwa.gotIt')}
        </Button>
      }
    >
      <ol className="space-y-3 text-sm text-foreground">
        {[t('pwa.iosStep1'), t('pwa.iosStep2'), t('pwa.iosStep3')].map((step, index) => (
          <li key={step} className="flex gap-3">
            <span
              aria-hidden="true"
              className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary"
            >
              {index + 1}
            </span>
            <span className="leading-relaxed">{step}</span>
          </li>
        ))}
      </ol>
      <p className="mt-4 rounded-lg bg-muted/60 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
        {t('pwa.iosNote')}
      </p>
    </Modal>
  );

  const icon = <Download width={16} height={16} aria-hidden="true" />;

  if (compact) {
    return (
      <>
        <button
          type="button"
          onClick={() => void handleClick()}
          disabled={isInstalling}
          aria-label={label}
          title={label}
          className={[
            'inline-flex size-8 shrink-0 items-center justify-center rounded-md text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
            className ?? 'text-muted-foreground hover:bg-accent hover:text-foreground',
          ].join(' ')}
        >
          {icon}
        </button>
        {iosDialog}
      </>
    );
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => void handleClick()}
        disabled={isInstalling}
        className={className}
      >
        {icon}
        {label}
      </Button>
      {iosDialog}
    </>
  );
}
