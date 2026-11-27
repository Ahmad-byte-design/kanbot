import { ThemeAnimationType, useModeAnimation } from 'react-theme-switch-animation';
import { useThemeStore } from '../store/theme.store';

/** Mask used by the custom GIF reveal. Lives in `public/`. */
export const THEME_SWITCH_GIF = '/theme-switch.gif';

/**
 * One animated theme switch for every trigger in the app.
 *
 * `react-theme-switch-animation` owns the View Transition and GIF mask; the
 * Zustand store stays the source of truth so the persisted theme, `<html>`
 * class and every toggle remain in sync.
 */
export function useThemeAnimation() {
  const theme = useThemeStore((state) => state.theme);
  const setTheme = useThemeStore((state) => state.setTheme);

  const { ref, toggleSwitchTheme } = useModeAnimation({
    animationType: ThemeAnimationType.GIF,
    gifUrl: THEME_SWITCH_GIF,
    duration: 2000,
    isDarkMode: theme === 'dark',
    onDarkModeChange: (isDark) => setTheme(isDark ? 'dark' : 'light'),
  });

  return { ref, isDarkMode: theme === 'dark', toggleSwitchTheme };
}
