import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { AppError } from '../../lib/errors.js';
import { log } from './logger.js';

/** A successful result with both a readable JSON text block and structured data. */
export function ok(data: Record<string, unknown>, summary?: string): CallToolResult {
  const json = JSON.stringify(data, null, 2);
  return {
    content: [{ type: 'text', text: summary ? `${summary}\n\n${json}` : json }],
    structuredContent: data,
  };
}

function errorDetails(details: unknown): string {
  if (details === undefined) return '';
  try {
    return `\nDetails: ${JSON.stringify(details)}`;
  } catch {
    return '';
  }
}

/**
 * Convert thrown errors into MCP tool errors. The MCP process keeps running;
 * the client sees `isError: true` and a message it can show to the user.
 */
export async function runTool(name: string, fn: () => Promise<CallToolResult>): Promise<CallToolResult> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof AppError) {
      const text = `${err.code}: ${err.message}${errorDetails(err.details)}`;
      // Expected domain errors are not server faults; keep the log concise.
      log.warn(`${name} failed: ${text}`);
      return { content: [{ type: 'text', text }], isError: true };
    }

    const message = err instanceof Error ? err.message : String(err);
    log.error(`${name} crashed: ${message}`, err instanceof Error ? err.stack : undefined);
    const safe =
      message.includes('Cannot read the Kanbot database') || message.includes('database is busy')
        ? message
        : 'Unexpected error while running the tool. See the Kanbot MCP log (stderr) for details.';
    return { content: [{ type: 'text', text: `INTERNAL_ERROR: ${safe}` }], isError: true };
  }
}
