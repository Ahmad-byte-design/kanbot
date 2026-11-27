/**
 * One shared install-prompt state for the whole app.
 *
 * `beforeinstallprompt` fires once and the captured event can only be used
 * once, so every install button reads from this module-level store instead of
 * listening on its own. Components subscribe with `useSyncExternalStore`.
 */

export type InstallOutcome = 'accepted' | 'dismissed' | 'unavailable';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt: () => Promise<void>;
}

export interface InstallState {
  /** The browser offered an install prompt and it has not been used yet. */
  canInstall: boolean;
  /** The app is already running installed, or the browser confirmed an install. */
  installed: boolean;
  /** iOS has no `beforeinstallprompt`; show manual "Add to Home Screen" steps. */
  isIos: boolean;
}

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const query =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(display-mode: standalone)')
      : null;
  const iosStandalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return query?.matches === true || iosStandalone;
}

function detectIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

let state: InstallState = {
  canInstall: false,
  installed: isStandalone(),
  isIos: detectIos(),
};

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let initialized = false;
const listeners = new Set<() => void>();

function setState(patch: Partial<InstallState>): void {
  const next = { ...state, ...patch };
  if (
    next.canInstall === state.canInstall &&
    next.installed === state.installed &&
    next.isIos === state.isIos
  ) {
    return;
  }
  state = next;
  for (const listener of listeners) listener();
}

/** Attach the browser install listeners once. Safe to call repeatedly. */
export function initializeInstallPrompt(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    setState({ canInstall: true });
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    setState({ canInstall: false, installed: true });
  });

  const query =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(display-mode: standalone)')
      : null;
  query?.addEventListener?.('change', (event) => {
    if (event.matches) setState({ installed: true });
  });
}

export function subscribeInstallState(listener: () => void): () => void {
  initializeInstallPrompt();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getInstallState(): InstallState {
  return state;
}

/** Open the browser's native install prompt. */
export async function promptInstall(): Promise<InstallOutcome> {
  const event = deferredPrompt;
  if (!event) return 'unavailable';

  // A captured event is single-use; a later `beforeinstallprompt` replaces it.
  deferredPrompt = null;
  setState({ canInstall: false });

  try {
    await event.prompt();
    const choice = await event.userChoice;
    return choice.outcome;
  } catch {
    return 'unavailable';
  }
}
