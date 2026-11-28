/**
 * The user the MCP server acts as.
 *
 * Kanbot data is user-scoped, so a local MCP server needs an identity. The
 * recommended configuration sets `KANBOT_MCP_USER_EMAIL` explicitly. Without
 * it, a single-user database resolves automatically; a multi-user database
 * falls back to the oldest account and prints a warning to stderr.
 */
import { db, type UserRecord } from '../../db/store.js';
import { AppError } from '../../lib/errors.js';
import { log } from './logger.js';

let warnedFallback = false;

/** Supplies the acting Kanbot user for one MCP server/session. */
export type GetActingUser = () => UserRecord;

export interface ActingUserRef {
  id: string;
  name: string;
  email: string;
}

export function toActingUserRef(user: UserRecord): ActingUserRef {
  return { id: user.id, name: user.name, email: user.email };
}

export function resolveActingUser(): UserRecord {
  const users = db.data.users ?? [];
  const email = process.env.KANBOT_MCP_USER_EMAIL?.trim().toLowerCase();
  const id = process.env.KANBOT_MCP_USER_ID?.trim();

  if (email) {
    const user = users.find((candidate) => candidate.email.toLowerCase() === email);
    if (!user) {
      throw new AppError(
        500,
        'INTERNAL_ERROR',
        `No Kanbot user has the email "${email}". Set KANBOT_MCP_USER_EMAIL to an existing account.`,
      );
    }
    return user;
  }

  if (id) {
    const user = users.find((candidate) => candidate.id === id);
    if (!user) {
      throw new AppError(
        500,
        'INTERNAL_ERROR',
        `No Kanbot user has the id "${id}". Set KANBOT_MCP_USER_ID to an existing account.`,
      );
    }
    return user;
  }

  if (users.length === 0) {
    throw new AppError(
      500,
      'INTERNAL_ERROR',
      'The Kanbot database has no users. Run `npm run seed` or register an account first.',
    );
  }

  if (users.length === 1) return users[0]!;

  const user = [...users].sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0]!;
  if (!warnedFallback) {
    warnedFallback = true;
    log.warn(
      `Multiple users exist and KANBOT_MCP_USER_EMAIL is not set; acting as "${user.email}". ` +
        'Set KANBOT_MCP_USER_EMAIL in the Claude Desktop configuration to choose another account.',
    );
  }
  return user;
}
