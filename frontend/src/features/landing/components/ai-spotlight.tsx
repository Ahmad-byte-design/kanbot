import { CheckIcon, SparklesIcon } from '../../../assets/icons';
import { useTranslation } from '../../../i18n';

export function AiSpotlight() {
  const { t } = useTranslation();
  const bullets = [t('landing.aiBullet1'), t('landing.aiBullet2'), t('landing.aiBullet3')];

  return (
    <section className="relative isolate overflow-hidden border-t border-border/70 bg-sidebar py-16 text-sidebar-foreground sm:py-24">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 end-0 size-[30rem] rounded-full bg-primary/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-40 start-0 size-[26rem] rounded-full bg-[color-mix(in_oklab,var(--brand-accent)_22%,transparent)] blur-3xl"
      />

      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:gap-14">
        <div>
          <p className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-sidebar-muted">
            <SparklesIcon width={14} height={14} className="text-brand-accent" />
            {t('landing.aiEyebrow')}
          </p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-[2.15rem]">
            {t('landing.aiTitle')}
          </h2>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-sidebar-muted">
            {t('landing.aiBody')}
          </p>

          <ul className="mt-6 flex flex-col gap-3">
            {bullets.map((bullet) => (
              <li key={bullet} className="flex items-center gap-2.5 text-sm text-sidebar-foreground/90">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-brand-accent/15 text-brand-accent">
                  <CheckIcon width={12} height={12} strokeWidth={2.6} />
                </span>
                {bullet}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-md">
          <div
            aria-hidden="true"
            className="absolute inset-x-8 top-6 bottom-0 rounded-3xl border border-white/10 bg-white/5"
          />
          <div className="relative rounded-2xl border border-white/15 bg-card p-5 text-card-foreground shadow-[0_34px_80px_-30px_rgba(0,0,0,0.65)]">
            <div className="flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary">
                <SparklesIcon width={16} height={16} />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  {t('landing.aiCardLabel')}
                </p>
                <p className="text-[13px] font-semibold text-foreground">
                  {t('landing.aiCardTitle')}
                </p>
              </div>
            </div>

            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted">
              <span className="block h-full w-3/4 rounded-full bg-gradient-to-r from-primary to-brand-accent" />
            </div>

            <p className="mt-4 text-[13px] leading-relaxed text-muted-foreground">
              {t('landing.aiCardBody')}
            </p>

            <p className="mt-4 border-t border-border pt-3 text-[11px] text-muted-foreground">
              {t('landing.aiCardFootnote')}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
