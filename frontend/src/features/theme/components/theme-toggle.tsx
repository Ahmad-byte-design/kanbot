import type { CSSProperties } from 'react';
import { KanbotMark } from '../../../assets/brand/kanbot-mark';
import { useTranslation } from '../../../i18n';
import { useThemeAnimation } from '../hooks/use-theme-animation';

interface ThemeToggleProps {
  /** Compact icon-only button, used in dense toolbars. */
  compact?: boolean;
  className?: string;
}

/**
 * Switches between the light and dark token sets with the Kanbot logo reveal,
 * persisted in localStorage by the theme store.
 */
export function ThemeToggle({ compact = false, className }: ThemeToggleProps) {
  const { ref, isDarkMode, isSwitching, toggleSwitchTheme } = useThemeAnimation();
  const { t } = useTranslation();
  const next = isDarkMode ? t('theme.toLight') : t('theme.toDark');
  const label = isDarkMode ? t('theme.light') : t('theme.dark');
  const markStyle = {
    '--mark-rotation': isDarkMode ? '-12deg' : '0deg',
    '--mark-scale': isDarkMode ? '1.1' : '1',
  } as CSSProperties;

  return (
    <button
      ref={ref}
      type="button"
      onClick={() => void toggleSwitchTheme()}
      aria-label={next}
      title={next}
      className={[
        'inline-flex shrink-0 items-center gap-2 rounded-md text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
        compact ? 'size-8 justify-center' : 'px-2.5 py-1.5',
        className ?? 'text-muted-foreground hover:bg-accent hover:text-foreground',
      ].join(' ')}
    >
      <span
        aria-hidden="true"
        className="kanbot-mark inline-flex shrink-0 items-center justify-center"
        data-switching={isSwitching}
        style={markStyle}
      >
        <KanbotMark width={18} height={18} />
      </span>
      {compact ? null : <span>{label}</span>}
    </button>
  );
}
