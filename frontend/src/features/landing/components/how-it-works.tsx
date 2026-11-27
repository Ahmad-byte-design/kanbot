import { useTranslation, type TranslationKey } from '../../../i18n';

interface Step {
  title: TranslationKey;
  body: TranslationKey;
}

const steps: Step[] = [
  { title: 'landing.step1Title', body: 'landing.step1Body' },
  { title: 'landing.step2Title', body: 'landing.step2Body' },
  { title: 'landing.step3Title', body: 'landing.step3Body' },
];

export function HowItWorks() {
  const { t } = useTranslation();

  return (
    <section
      id="how"
      className="scroll-mt-20 border-t border-border/70 bg-muted/30 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">
            {t('landing.howEyebrow')}
          </p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-[2.15rem]">
            {t('landing.howTitle')}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            {t('landing.howDescription')}
          </p>
        </div>

        <ol className="mt-9 grid gap-3 md:grid-cols-3">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="relative rounded-xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(9,30,66,0.04)]"
            >
              <span
                aria-hidden="true"
                className="grid size-8 place-items-center rounded-full bg-primary font-display text-sm font-semibold text-primary-foreground"
              >
                {index + 1}
              </span>
              <h3 className="mt-4 font-display text-[15px] font-semibold tracking-tight text-foreground">
                {t(step.title)}
              </h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
                {t(step.body)}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
