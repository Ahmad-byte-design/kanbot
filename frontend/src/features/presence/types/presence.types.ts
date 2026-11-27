import type { PresenceMember, PresenceState } from '../../../types/api';

export type PresenceConnection = 'connecting' | 'live' | 'reconnecting' | 'offline';

/** A remote pointer, already normalized to the collaborative surface. */
export interface PresenceCursor {
  userId: string;
  displayName: string;
  cursorColor: string;
  x: number;
  y: number;
  /** Local receive time, used to expire stale cursors. */
  updatedAt: number;
}

export interface PresenceContextValue {
  /** False for personal projects, which have no collaborators. */
  enabled: boolean;
  connection: PresenceConnection;
  members: PresenceMember[];
  cursors: PresenceCursor[];
  ownUserId: string | null;
  selfState: PresenceState;
  surfaceId: string;
  setSurface: (surfaceId: string) => void;
  sendCursor: (x: number, y: number) => void;
  /** The pointer left the collaborative surface; hide it for peers. */
  hideCursor: () => void;
}
