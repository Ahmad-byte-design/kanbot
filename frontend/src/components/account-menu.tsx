import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { useAuthSession, useLogout } from '../features/auth';
import { useThemeAnimation } from '../features/theme';
import { accountInitials } from '../features/projects/lib/project-tone';
import { MCP_ROUTES } from '../features/mcp/constants/mcp.constants';
import { useTranslation } from '../i18n';
import { KanbotMark } from '../assets/brand/kanbot-mark';
import { ChevronDownIcon, LanguagesIcon, LogoutIcon, PlugIcon } from '../assets/icons';

type AccountMenuTone = 'default' | 'sidebar';

interface AccountMenuProps {
  /** Show only the avatar; the name and email stay inside the menu. */
  compact?: boolean;
  /** Colour the trigger for the dark workspace rail instead of a light header. */
  tone?: AccountMenuTone;
  /** Open the menu above the trigger (sidebar footer) or below it (top bars). */
  direction?: 'up' | 'down';
  /** Align the panel to the inline end by default so it stays on screen. */
  align?: 'start' | 'end';
  className?: string;
}

const ITEM =
  'flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-start text-[13px] outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground';

/**
 * The account chip and its dropdown: theme, language and sign-out live in one
 * place, so the workspace chrome stays quiet wherever the user is.
 */
export function AccountMenu({
  compact = false,
  tone = 'default',
  direction = 'down',
  align = 'end',
  className,
}: AccountMenuProps) {
  const { user } = useAuthSession();
  const logout = useLogout();
  const { t, locale, toggleLocale } = useTranslation();
  const { ref: themeButtonRef, isDarkMode, isSwitching, toggleSwitchTheme } = useThemeAnimation();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const sidebar = tone === 'sidebar';
  const markStyle = {
    '--mark-rotation': isDarkMode ? '-12deg' : '0deg',
    '--mark-scale': isDarkMode ? '1.1' : '1',
  } as CSSProperties;

  useEffect(() => {
    if (!open) return;

    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (containerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      triggerRef.current?.focus();
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const avatar = (
    <span
      aria-hidden="true"
      className={[
        'grid size-8 shrink-0 place-items-center rounded-full text-[11px] font-semibold',
        sidebar
          ? 'bg-white/10 text-sidebar-foreground'
          : 'bg-secondary text-secondary-foreground',
      ].join(' ')}
    >
      {accountInitials(user?.name, user?.email)}
    </span>
  );

  const trigger = compact ? (
    <button
      ref={triggerRef}
      type="button"
      onClick={() => setOpen((value) => !value)}
      aria-label={t('shell.accountMenu')}
      aria-haspopup="menu"
      aria-expanded={open}
      title={t('shell.accountMenu')}
      className={[
        'grid size-8 shrink-0 place-items-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
        sidebar
          ? 'text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-foreground focus-visible:ring-white/40'
          : 'text-muted-foreground hover:bg-accent hover:text-foreground',
      ].join(' ')}
    >
      {avatar}
    </button>
  ) : (
    <button
      ref={triggerRef}
      type="button"
      onClick={() => setOpen((value) => !value)}
      aria-label={t('shell.accountMenu')}
      aria-haspopup="menu"
      aria-expanded={open}
      className={[
        'inline-flex min-w-0 items-center gap-2 rounded-lg p-1 text-start outline-none transition-colors focus-visible:ring-2',
        sidebar
          ? 'w-full text-sidebar-foreground hover:bg-sidebar-hover focus-visible:ring-white/40'
          : 'border border-border bg-card text-foreground hover:bg-accent focus-visible:ring-ring',
      ].join(' ')}
    >
      {avatar}
      <span className="min-w-0 flex-1">
        <span
          className={[
            'block truncate text-[13px] font-medium',
            sidebar ? 'text-sidebar-foreground' : 'text-foreground',
          ].join(' ')}
        >
          {user?.name ?? t('shell.signedIn')}
        </span>
        <span
          className={[
            'block truncate text-[10px]',
            sidebar ? 'text-sidebar-muted' : 'text-muted-foreground',
          ].join(' ')}
        >
          {user?.email}
        </span>
      </span>
      <ChevronDownIcon
        width={15}
        height={15}
        className={[
          'shrink-0 transition-transform',
          sidebar ? 'text-sidebar-muted' : 'text-muted-foreground',
          open ? 'rotate-180' : '',
        ].join(' ')}
      />
    </button>
  );

  return (
    <div ref={containerRef} className={['relative', className].filter(Boolean).join(' ')}>
      {trigger}

      {open ? (
        <div
          ref={menuRef}
          role="menu"
          aria-label={t('shell.accountMenu')}
          className={[
            'absolute z-50 w-64 max-w-[calc(100vw-1.5rem)] rounded-xl border border-border bg-card p-1 text-card-foreground shadow-2xl shadow-black/15',
            direction === 'up' ? 'bottom-full mb-2' : 'top-full mt-2',
            align === 'start' ? 'start-0' : 'end-0',
          ].join(' ')}
        >
          <div className="flex items-center gap-2.5 rounded-lg bg-muted/50 px-2.5 py-2">
            {avatar}
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-foreground">
                {user?.name ?? t('shell.signedIn')}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">{user?.email}</p>
            </div>
          </div>

          <div className="my-1 border-t border-border" role="separator" />

          <button
            ref={themeButtonRef}
            type="button"
            role="menuitem"
            className={ITEM}
            aria-label={isDarkMode ? t('theme.toLight') : t('theme.toDark')}
            onClick={() => void toggleSwitchTheme()}
          >
            <span
              aria-hidden="true"
              className="kanbot-mark inline-flex shrink-0 items-center justify-center"
              data-switching={isSwitching}
              style={markStyle}
            >
              <KanbotMark width={16} height={16} />
            </span>
            <span className="flex-1">{isDarkMode ? t('theme.light') : t('theme.dark')}</span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {t('shell.theme')}
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            className={ITEM}
            aria-label={t('locale.switch')}
            onClick={toggleLocale}
          >
            <LanguagesIcon width={16} height={16} className="shrink-0 text-muted-foreground" />
            <span className="flex-1">{locale === 'ar' ? t('locale.english') : t('locale.arabic')}</span>
            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
              {locale === 'ar' ? 'ع' : 'EN'}
            </span>
          </button>

          <div className="my-1 border-t border-border" role="separator" />

          <Link
            to={MCP_ROUTES.page}
            role="menuitem"
            onClick={() => setOpen(false)}
            className={ITEM}
          >
            <PlugIcon width={16} height={16} className="shrink-0 text-muted-foreground" />
            <span className="flex-1">{t('mcp.menuLabel')}</span>
            <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {t('mcp.menuBadge')}
            </span>
          </Link>

          <div className="my-1 border-t border-border" role="separator" />

          <button
            type="button"
            role="menuitem"
            className={[ITEM, 'text-destructive hover:bg-destructive/10 hover:text-destructive'].join(
              ' ',
            )}
            onClick={() => {
              setOpen(false);
              logout();
            }}
          >
            <LogoutIcon width={16} height={16} className="shrink-0" />
            {t('shell.signOut')}
          </button>
        </div>
      ) : null}
    </div>
  );
}
