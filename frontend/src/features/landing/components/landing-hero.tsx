import { CheckIcon } from '../../../assets/icons';
import { useTranslation } from '../../../i18n';
import { AUTH_ROUTES, useAuthSession } from '../../auth';
import { PROJECT_ROUTES } from '../../projects';
import { BoardPreview } from './board-preview';
import { AnchorButton, LinkButton } from './landing-link';

export function LandingHero() {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuthSession();
  const trust = [t('landing.trust1'), t('landing.trust2'), t('landing.trust3')];

  return (
    <section
      id="product"
      className="auth-stage relative isolate scroll-mt-20 overflow-hidden"
    >
      <div className="auth-grid-fine pointer-events-none absolute inset-0 opacity-70" aria-hidden="true" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-36 -end-28 size-[32rem] rounded-full bg-primary/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-44 -start-28 size-[30rem] rounded-full bg-[color-mix(in_oklab,var(--brand-accent)_14%,transparent)] blur-3xl"
      />

      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-10 lg:py-24">
        <div className="max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/75 px-3 py-1 text-[11px] font-medium text-muted-foreground shadow-sm backdrop-blur">
            <span className="size-1.5 rounded-full bg-brand-accent" aria-hidden="true" />
            {t('landing.eyebrow')}
          </span>

          <h1 className="mt-5 font-display text-[2.5rem] font-semibold leading-[1.04] tracking-tight text-foreground sm:text-[3.25rem] lg:text-[3.75rem]">
            {t('landing.headlineA')}
            <br />
            <span className="bg-gradient-to-r from-primary via-primary to-brand-accent bg-clip-text text-transparent">
              {t('landing.headlineB')}
            </span>
          </h1>

          <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-muted-foreground">
            {t('landing.description')}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-2.5">
            {isAuthenticated ? (
              <LinkButton to={PROJECT_ROUTES.list} size="lg">
                {t('landing.openWorkspace')}
              </LinkButton>
            ) : (
              <LinkButton to={AUTH_ROUTES.register} size="lg">
                {t('landing.ctaPrimary')}
              </LinkButton>
            )}
            <AnchorButton href="#how" variant="outline" size="lg">
              {t('landing.ctaSecondary')}
            </AnchorButton>
          </div>

          <ul className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
            {trust.map((item) => (
              <li key={item} className="inline-flex items-center gap-1.5">
                <span className="grid size-4 shrink-0 place-items-center rounded-full bg-success/10 text-success">
                  <CheckIcon width={11} height={11} strokeWidth={2.6} />
                </span>
                {item}
              </li>
            ))}
          </ul>
        </div>

        <BoardPreview />
      </div>
    </section>
  );
}
