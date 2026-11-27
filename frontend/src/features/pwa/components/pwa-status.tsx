import { useEffect } from 'react';
import { CloudOff, CircleCheck, RefreshCw, X } from 'lucide-react';
import { Button } from '../../../components/ui';
import { useTranslation } from '../../../i18n';
import { useOnlineStatus } from '../hooks/use-online-status';
import { useRegisterSW } from '../lib/register-sw';

const TOAST =
  'pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-xl border border-border bg-card px-4 py-3 text-card-foreground shadow-xl';

/**
 * Global PWA status surface: connectivity, the "new version is available"
 * prompt and the one-time "ready to work offline" confirmation.
 */
export function PwaStatus() {
  const { t } = useTranslation();
  const online = useOnlineStatus();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW();

  // The offline-ready note is informational; do not make the user dismiss it.
  useEffect(() => {
    if (!offlineReady) return;
    const timer = window.setTimeout(() => setOfflineReady(false), 6000);
    return () => window.clearTimeout(timer);
  }, [offlineReady, setOfflineReady]);

  if (online && !needRefresh && !offlineReady) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4">
      {!online ? (
        <div role="status" aria-live="polite" className={TOAST}>
          <CloudOff className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <p className="flex-1 text-[13px] leading-relaxed">{t('pwa.offline')}</p>
        </div>
      ) : null}

      {needRefresh ? (
        <div role="alert" className={TOAST}>
          <RefreshCw className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-medium">{t('pwa.updateTitle')}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {t('pwa.updateBody')}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <Button type="button" size="sm" onClick={() => void updateServiceWorker(true)}>
                {t('pwa.reload')}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setNeedRefresh(false)}>
                {t('pwa.later')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {offlineReady ? (
        <div role="status" aria-live="polite" className={TOAST}>
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <p className="flex-1 text-[13px] leading-relaxed">{t('pwa.offlineReady')}</p>
          <button
            type="button"
            onClick={() => setOfflineReady(false)}
            aria-label={t('pwa.dismiss')}
            title={t('pwa.dismiss')}
            className="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
