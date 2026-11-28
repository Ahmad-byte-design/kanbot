import { useCallback, useEffect, useRef, useState } from 'react';
import { ThemeAnimationType, useModeAnimation } from 'react-theme-switch-animation';
import { playLogoReveal } from '../lib/play-logo-reveal';
import { useThemeStore } from '../store/theme.store';

/** Logo silhouette used as the reveal mask. Lives in `public/`. */
export const THEME_SWITCH_MASK = '/kanbot-switch.svg';

/** @deprecated Kept for older imports that still expect the GIF name. */
export const THEME_SWITCH_GIF = THEME_SWITCH_MASK;

const MARK_ANIMATION_MS = 700;

/**
 * One animated theme switch for every trigger in the app.
 *
 * `react-theme-switch-animation` owns the View Transition and logo mask. When
 * the browser has no View Transition API, a logo-shaped overlay carries the
 * same reveal. The Zustand store stays the source of truth so the persisted
 * theme, `<html>` class and every toggle remain in sync.
 */
export function useThemeAnimation() {
  const theme = useThemeStore((state) => state.theme);
  const setTheme = useThemeStore((state) => state.setTheme);
  const [isSwitching, setIsSwitching] = useState(false);
  const switchTimerRef = useRef<number | null>(null);

  const { ref, toggleSwitchTheme: toggleWithLibrary } = useModeAnimation({
    animationType: ThemeAnimationType.GIF,
    gifUrl: THEME_SWITCH_MASK,
    duration: 1400,
    isDarkMode: theme === 'dark',
    onDarkModeChange: (isDark) => setTheme(isDark ? 'dark' : 'light'),
  });

  useEffect(
    () => () => {
      if (switchTimerRef.current !== null) window.clearTimeout(switchTimerRef.current);
    },
    [],
  );

  const toggleSwitchTheme = useCallback(async () => {
    setIsSwitching(true);

    const supportsViewTransition =
      typeof (document as Document & { startViewTransition?: unknown }).startViewTransition ===
      'function';
    if (!supportsViewTransition) playLogoReveal(ref.current);

    await toggleWithLibrary();

    if (switchTimerRef.current !== null) window.clearTimeout(switchTimerRef.current);
    switchTimerRef.current = window.setTimeout(() => setIsSwitching(false), MARK_ANIMATION_MS);
  }, [ref, toggleWithLibrary]);

  return {
    ref,
    isDarkMode: theme === 'dark',
    isSwitching,
    toggleSwitchTheme,
  };
}
