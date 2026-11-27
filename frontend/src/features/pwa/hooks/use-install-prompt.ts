import { useCallback, useState, useSyncExternalStore } from 'react';
import {
  getInstallState,
  promptInstall,
  subscribeInstallState,
  type InstallOutcome,
  type InstallState,
} from '../lib/install-store';

export interface UseInstallPrompt extends InstallState {
  isInstalling: boolean;
  /** iOS Safari cannot show a native prompt, so the button opens directions. */
  showIosInstructions: boolean;
  install: () => Promise<InstallOutcome>;
}

/** Reads the shared install state and exposes a one-shot install action. */
export function useInstallPrompt(): UseInstallPrompt {
  const state = useSyncExternalStore(subscribeInstallState, getInstallState, getInstallState);
  const [isInstalling, setIsInstalling] = useState(false);

  const install = useCallback(async () => {
    setIsInstalling(true);
    try {
      return await promptInstall();
    } finally {
      setIsInstalling(false);
    }
  }, []);

  return {
    ...state,
    isInstalling,
    showIosInstructions: state.isIos && !state.installed && !state.canInstall,
    install,
  };
}
