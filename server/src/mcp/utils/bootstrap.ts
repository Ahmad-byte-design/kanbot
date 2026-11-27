/**
 * Environment bootstrap for the standalone MCP process.
 *
 * Claude Desktop launches the server with a working directory that is not the
 * `server/` folder. The existing backend resolves `DATA_FILE` relative to
 * `process.cwd()`, so we must normalise it before `config/env.ts` and the JSON
 * store are imported.
 *
 * This module deliberately has no dependency on `config/env.ts` or `db/store.ts`
 * so it can run before either is evaluated.
 */
import { existsSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

/**
 * `src/mcp/utils/bootstrap.ts` and `dist/mcp/utils/bootstrap.js` are both three
 * directories below `server/`.
 */
export const SERVER_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

export function bootstrapMcpEnv(): void {
  process.env.DOTENV_CONFIG_QUIET ??= 'true';
  process.env.DOTENV_CONFIG_PATH ??= resolve(SERVER_ROOT, '.env');

  const envFile = resolve(SERVER_ROOT, '.env');
  if (existsSync(envFile)) {
    // `override: false` keeps variables supplied by the MCP client config (or
    // the shell) authoritative over .env.
    dotenv.config({ path: envFile, quiet: true, override: false });
  }

  const configured = process.env.DATA_FILE?.trim();
  process.env.DATA_FILE = configured
    ? isAbsolute(configured)
      ? configured
      : resolve(SERVER_ROOT, configured)
    : resolve(SERVER_ROOT, 'data/db.json');
}
