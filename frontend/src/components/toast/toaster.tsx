import { lt } from '../../i18n';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckIcon, CloseIcon, InfoIcon } from '../../assets/icons';
import { useToastStore, type ToastVariant } from './toast.store';

const VARIANT_STYLES: Record<ToastVariant, string> = {
  success: 'border-success/30 bg-card text-foreground',
  error: 'border-destructive/35 bg-card text-foreground',
  info: 'border-border bg-card text-foreground',
};

const ICON_STYLES: Record<ToastVariant, string> = {
  success: 'bg-success/10 text-success',
  error: 'bg-destructive/10 text-destructive',
  info: 'bg-primary/10 text-primary',
};

const ICONS = {
  success: CheckIcon,
  error: CloseIcon,
  info: InfoIcon,
} as const;

/** Renders the global toast queue. Mounted once, inside `App`. */
export function Toaster() {
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4 sm:items-end sm:pe-6"
    >
      <AnimatePresence initial={false}>
        {toasts.map((item) => {
          const Icon = ICONS[item.variant];

          return (
            <motion.div
              key={item.id}
              role="status"
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              className={[
                'pointer-events-auto flex w-full max-w-sm items-start gap-2.5 rounded-xl border p-3 shadow-lg shadow-black/10',
                VARIANT_STYLES[item.variant],
              ].join(' ')}
            >
              <span
                className={[
                  'grid size-7 shrink-0 place-items-center rounded-full',
                  ICON_STYLES[item.variant],
                ].join(' ')}
                aria-hidden="true"
              >
                <Icon width={14} height={14} />
              </span>
              <p className="min-w-0 flex-1 pt-1 text-[13px] leading-snug">{item.message}</p>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label={lt('Dismiss notification')}
                className="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <CloseIcon width={13} height={13} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
