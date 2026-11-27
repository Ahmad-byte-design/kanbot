import { motion, useReducedMotion } from 'framer-motion';
import { SparklesIcon } from '../../../assets/icons';
import { useTranslation, type TranslationKey } from '../../../i18n';

interface PreviewCard {
  key: string;
  title: TranslationKey;
  bar: string;
}

interface PreviewColumn {
  id: string;
  label: TranslationKey;
  dot: string;
  count: number;
  cards: PreviewCard[];
}

const columns: PreviewColumn[] = [
  {
    id: 'backlog',
    label: 'landing.columnBacklog',
    dot: 'bg-status-todo',
    count: 4,
    cards: [
      { key: 'KB-131', title: 'landing.card1', bar: 'bg-status-todo' },
      { key: 'KB-132', title: 'landing.card2', bar: 'bg-status-todo' },
    ],
  },
  {
    id: 'progress',
    label: 'landing.columnProgress',
    dot: 'bg-status-in-progress',
    count: 2,
    cards: [
      { key: 'KB-127', title: 'landing.card3', bar: 'bg-status-in-progress' },
      { key: 'KB-129', title: 'landing.card4', bar: 'bg-status-in-progress' },
    ],
  },
  {
    id: 'review',
    label: 'landing.columnReview',
    dot: 'bg-status-in-review',
    count: 1,
    cards: [{ key: 'KB-128', title: 'landing.card5', bar: 'bg-status-in-review' }],
  },
  {
    id: 'done',
    label: 'landing.columnDone',
    dot: 'bg-status-done',
    count: 5,
    cards: [{ key: 'KB-124', title: 'landing.card6', bar: 'bg-status-done' }],
  },
];

/** Decorative product mock: a miniature sprint board with a floating AI card. */
export function BoardPreview() {
  const { t } = useTranslation();
  const reducedMotion = useReducedMotion();

  return (
    <div className="relative mx-auto w-full max-w-xl pb-6 lg:max-w-none" aria-hidden="true">
      <motion.div
        initial={reducedMotion ? false : { opacity: 0, y: 26, rotate: -1 }}
        animate={{ opacity: 1, y: 0, rotate: 0 }}
        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 0.1 }}
        className="rounded-2xl border border-border/80 bg-card/90 p-2.5 shadow-[0_34px_90px_-34px_rgba(9,30,66,0.5)] backdrop-blur-xl sm:p-3.5"
      >
        <div className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-background/70 px-2.5 py-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-destructive/60" />
            <span className="size-1.5 rounded-full bg-amber-500/70" />
            <span className="size-1.5 rounded-full bg-success/70" />
            <span className="ms-1.5 truncate text-[10px] font-semibold text-foreground">
              {t('landing.previewSprint')}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="h-1.5 w-12 overflow-hidden rounded-full bg-muted sm:w-16">
              <span className="block h-full w-2/3 rounded-full bg-primary" />
            </span>
            <span className="text-[9px] font-medium tabular-nums text-muted-foreground">
              {t('landing.previewProgress', { done: 8, total: 12 })}
            </span>
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {columns.map((column) => (
            <div key={column.id} className="rounded-xl bg-muted/55 p-1.5 sm:p-2">
              <div className="flex items-center gap-1.5">
                <span className={`size-1.5 shrink-0 rounded-full ${column.dot}`} />
                <span className="truncate text-[9px] font-semibold text-foreground sm:text-[10px]">
                  {t(column.label)}
                </span>
                <span className="ms-auto text-[8px] font-medium tabular-nums text-muted-foreground sm:text-[9px]">
                  {column.count}
                </span>
              </div>

              <div className="mt-1.5 space-y-1.5">
                {column.cards.map((card) => (
                  <div
                    key={card.key}
                    className="rounded-lg border border-border/80 bg-card p-1.5 shadow-[0_1px_2px_rgba(9,30,66,0.06)]"
                  >
                    <p className="text-[8px] font-semibold tracking-wide text-muted-foreground">
                      {card.key}
                    </p>
                    <p className="mt-0.5 text-[9px] font-medium leading-snug text-foreground sm:text-[10px]">
                      {t(card.title)}
                    </p>
                    <div className="mt-1.5 flex gap-1">
                      <span className={`h-1 w-6 rounded-full ${card.bar}`} />
                      <span className="h-1 w-3 rounded-full bg-muted-foreground/20" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </motion.div>

      <motion.div
        animate={reducedMotion ? undefined : { y: [0, -6, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -bottom-1 end-3 z-10 flex max-w-[13rem] items-start gap-2 rounded-xl border border-border bg-card p-2.5 shadow-[0_18px_40px_-18px_rgba(9,30,66,0.55)] sm:end-6"
      >
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          <SparklesIcon width={14} height={14} />
        </span>
        <span className="min-w-0">
          <span className="block text-[8px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            {t('landing.previewAiTitle')}
          </span>
          <span className="mt-0.5 block text-[11px] font-medium leading-snug text-foreground">
            {t('landing.previewAiBody')}
          </span>
        </span>
      </motion.div>
    </div>
  );
}
