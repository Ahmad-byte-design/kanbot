/** Presence is ephemeral: these limits only shape the in-memory session. */

/** Client heartbeat interval; the server expires a session after 35s. */
export const PRESENCE_HEARTBEAT_MS = 15_000;

/** Reconnect backoff: 1s, 2s, 4s … capped at 30s. */
export const PRESENCE_RECONNECT_BASE_MS = 1_000;
export const PRESENCE_RECONNECT_MAX_MS = 30_000;

/** A remote cursor disappears after this long without a move. */
export const PRESENCE_CURSOR_TTL_MS = 5_000;
export const PRESENCE_CURSOR_SWEEP_MS = 1_000;

/** ~20 cursor updates per second, as required. */
export const PRESENCE_CURSOR_THROTTLE_MS = 50;

import { lt } from '../../../i18n';

export const PRESENCE_CONNECTION_LABEL = {
  get connecting() { return lt('Connecting'); },
  get live() { return lt('Live'); },
  get reconnecting() { return lt('Reconnecting'); },
  get offline() { return lt('Offline'); },
} as const;
