import { Link } from 'react-router';
import { useTranslation } from '../../../i18n';
import { AUTH_ROUTES } from '../../auth';
import { PROJECT_ROUTES } from '../../projects';

const linkClass =
  'rounded-sm text-[13px] text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring';

export function LandingFooter() {
  const { t } = useTranslation();
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border/70 bg-background">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[minmax(0,1.5fr)_minmax(0,0.6fr)_minmax(0,0.6fr)]">
        <div>
          <Link
            to={AUTH_ROUTES.root}
            className="inline-flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <img src="/kanbot-icon.svg" alt="" className="size-8 rounded-lg shadow-sm" />
            <span className="font-display text-lg font-semibold tracking-tight text-foreground">
              Kanbot
            </span>
          </Link>
          <p className="mt-3 max-w-xs text-[13px] leading-relaxed text-muted-foreground">
            {t('landing.footerTagline')}
          </p>
        </div>

        <nav aria-label={t('landing.footerProduct')}>
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground">
            {t('landing.footerProduct')}
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            <li>
              <a href="#product" className={linkClass}>
                {t('landing.footerBoard')}
              </a>
            </li>
            <li>
              <a href="#features" className={linkClass}>
                {t('landing.navFeatures')}
              </a>
            </li>
            <li>
              <a href="#how" className={linkClass}>
                {t('landing.navHow')}
              </a>
            </li>
          </ul>
        </nav>

        <nav aria-label={t('landing.footerAccount')}>
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground">
            {t('landing.footerAccount')}
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            <li>
              <Link to={AUTH_ROUTES.login} className={linkClass}>
                {t('landing.footerSignIn')}
              </Link>
            </li>
            <li>
              <Link to={AUTH_ROUTES.register} className={linkClass}>
                {t('landing.footerCreate')}
              </Link>
            </li>
            <li>
              <Link to={PROJECT_ROUTES.list} className={linkClass}>
                {t('landing.footerWorkspace')}
              </Link>
            </li>
          </ul>
        </nav>
      </div>

      <div className="border-t border-border/70">
        <div className="mx-auto max-w-6xl px-4 py-4 text-[11px] text-muted-foreground sm:px-6">
          <p>{t('landing.footerRights', { year })}</p>
        </div>
      </div>
    </footer>
  );
}
