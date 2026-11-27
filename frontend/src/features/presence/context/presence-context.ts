import { createContext, useContext, useEffect } from 'react';
import type { PresenceContextValue } from '../types/presence.types';

export const PresenceContext = createContext<PresenceContextValue | null>(null);

/** Presence is optional: components outside a provider render nothing. */
export function usePresence(): PresenceContextValue {
  const context = useContext(PresenceContext);
  return (
    context ?? {
      enabled: false,
      connection: 'offline',
      members: [],
      cursors: [],
      ownUserId: null,
      selfState: 'online',
      surfaceId: 'project',
      setSurface: () => {},
      sendCursor: () => {},
      hideCursor: () => {},
    }
  );
}

/** Declares which collaborative surface the current page is showing. */
export function usePresenceSurface(surfaceId: string) {
  const { setSurface } = usePresence();
  useEffect(() => {
    setSurface(surfaceId);
  }, [setSurface, surfaceId]);
}
