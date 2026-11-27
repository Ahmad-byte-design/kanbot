/**
 * Serialised, crash-tolerant access to the shared JSON database.
 *
 * The MCP server runs in its own process, next to the Express API. The store's
 * atomic write (temp file + rename) prevents a half-written `db.json`, and this
 * module adds two more safeguards:
 *
 * 1. Every MCP tool call goes through a single in-process queue.
 * 2. Every write takes a cross-process lock file and reloads the latest data
 *    from disk before mutating it, so the MCP process never writes a stale
 *    snapshot over changes made by the API.
 *
 * It is still a single-writer JSON store: avoid high-frequency concurrent
 * writes from the API and MCP at the same time.
 */
import { open, stat, unlink } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { db } from '../../db/store.js';
import { AppError } from '../../lib/errors.js';

const LOCK_RETRY_MS = 25;
const LOCK_TIMEOUT_MS = 5_000;
const LOCK_STALE_MS = 10_000;

let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function acquireLock(): Promise<() => Promise<void>> {
  const lockPath = `${db.filePath}.lock`;
  const started = Date.now();

  for (;;) {
    try {
      const handle = await open(lockPath, 'wx');
      await handle.writeFile(JSON.stringify({ pid: process.pid, at: new Date().toISOString() }));
      await handle.close();
      return async () => {
        await unlink(lockPath).catch(() => undefined);
      };
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err;

      // A crashed process can leave the file behind. Reclaim it once it is old
      // enough that no healthy operation could still be inside the critical
      // section.
      try {
        const info = await stat(lockPath);
        if (Date.now() - info.mtimeMs > LOCK_STALE_MS) {
          await unlink(lockPath).catch(() => undefined);
          continue;
        }
      } catch {
        // The owner removed it between EEXIST and stat; retry immediately.
        continue;
      }

      if (Date.now() - started > LOCK_TIMEOUT_MS) {
        throw new AppError(
          500,
          'INTERNAL_ERROR',
          'The Kanbot database is busy (another process holds the write lock). Try again in a moment.',
        );
      }
      await delay(LOCK_RETRY_MS + Math.floor(Math.random() * LOCK_RETRY_MS));
    }
  }
}

/** Wait for this process's pending writes, then load the current file. */
async function refresh(): Promise<void> {
  await db.flush();
  db.reload();
}

/** Run a read against the freshest snapshot. */
export function withReadTransaction<T>(fn: () => T | Promise<T>): Promise<T> {
  return enqueue(async () => {
    await refresh();
    return fn();
  });
}

/**
 * Run a mutation against the freshest snapshot under the cross-process lock.
 * The lock is held until the atomic flush completes.
 */
export function withWriteTransaction<T>(fn: () => T | Promise<T>): Promise<T> {
  return enqueue(async () => {
    const release = await acquireLock();
    try {
      await refresh();
      const result = await fn();
      await db.flush();
      return result;
    } finally {
      await release();
    }
  });
}
