import { Link } from 'react-router';
import { useTranslation } from '../../../i18n';
import { AUTH_ROUTES, useAuthSession } from '../../auth';
import { PROJECT_ROUTES } from '../../projects';

const primaryAction =
  'inline-flex h-11 items-center justify-center gap-2 rounded-md bg-primary-foreground px-5 text-sm font-medium text-primary outline-none transition-colors hover:bg-primary-foreground/90 focus-visible:ring-2 focus-visible:ring-primary-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-primary active:scale-[0.985]';

const secondaryAction =
  'inline-flex h-11 items-center justify-center gap-2 rounded-md border border-primary-foreground/35 px-5 text-sm font-medium text-primary-foreground outline-none transition-colors hover:bg-primary-foreground/10 focus-visible:ring-2 focus-visible:ring-primary-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-primary active:scale-[0.985]';

export function FinalCta() {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuthSession();

  return (
    <section className="border-t border-border/70 bg-background py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="relative isolate overflow-hidden rounded-2xl bg-gradient-to-br from-primary via-primary to-primary-active px-6 py-12 text-center text-primary-foreground shadow-[0_30px_70px_-35px_rgba(49,46,129,0.65)] sm:px-10 sm:py-16">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 start-1/2 size-72 -translate-x-1/2 rounded-full border border-primary-foreground/15"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 start-1/2 size-48 -translate-x-1/2 rounded-full border border-dashed border-primary-foreground/20"
          />

          <h2 className="relative font-display text-3xl font-semibold tracking-tight sm:text-[2.35rem]">
            {t('landing.finalTitle')}
          </h2>
          <p className="relative mx-auto mt-3 max-w-xl text-sm leading-relaxed text-primary-foreground/80">
            {t('landing.finalBody')}
          </p>

          <div className="relative mt-7 flex flex-wrap justify-center gap-2.5">
            {isAuthenticated ? (
              <Link to={PROJECT_ROUTES.list} className={primaryAction}>
                {t('landing.openWorkspace')}
              </Link>
            ) : (
              <>
                <Link to={AUTH_ROUTES.register} className={primaryAction}>
                  {t('landing.finalPrimary')}
                </Link>
                <Link to={AUTH_ROUTES.login} className={secondaryAction}>
                  {t('landing.finalSecondary')}
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
