import { Link } from 'react-router';
import { buttonClasses } from '../../../components/ui/button-styles';
import { LocaleSwitcher } from '../../../components/locale-switcher';
import { useTranslation } from '../../../i18n';
import { AUTH_ROUTES, useAuthSession } from '../../auth';
import { PROJECT_ROUTES } from '../../projects';
import { ThemeToggle } from '../../theme';

const navItems = [
  { href: '#product', key: 'landing.navProduct' },
  { href: '#features', key: 'landing.navFeatures' },
  { href: '#how', key: 'landing.navHow' },
] as const;

export function LandingHeader() {
  const { t } = useTranslation();
  const { isAuthenticated } = useAuthSession();

  const primary = isAuthenticated
    ? { to: PROJECT_ROUTES.list, label: t('landing.openWorkspace') }
    : { to: AUTH_ROUTES.register, label: t('landing.getStarted') };

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:h-16 sm:gap-3 sm:px-6">
        <Link
          to={AUTH_ROUTES.root}
          className="inline-flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <img src="/kanbot-icon.svg" alt="" className="size-8 rounded-lg shadow-sm" />
          <span className="font-display text-lg font-semibold tracking-tight text-foreground">
            Kanbot
          </span>
        </Link>

        <nav aria-label={t('landing.navLabel')} className="hidden items-center gap-1 md:flex">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-md px-3 py-1.5 text-[13px] font-medium text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t(item.key)}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-0.5 sm:gap-1">
          <ThemeToggle compact />
          <LocaleSwitcher compact />
          {!isAuthenticated ? (
            <Link
              to={AUTH_ROUTES.login}
              className="hidden rounded-md px-3 py-1.5 text-[13px] font-medium text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring sm:inline-flex"
            >
              {t('landing.signIn')}
            </Link>
          ) : null}
          <Link to={primary.to} className={buttonClasses({ className: 'ms-1 h-8 px-3 text-xs sm:h-9 sm:px-3.5 sm:text-[13px]' })}>
            {primary.label}
          </Link>
        </div>
      </div>
    </header>
  );
}
