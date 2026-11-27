/**
 * STDIO transport uses stdout for JSON-RPC. Anything written to stdout outside
 * the transport corrupts the protocol, so every diagnostic message goes to
 * stderr through this logger.
 */
const PREFIX = '[kanbot-mcp]';

function line(level: string, message: string): string {
  return `${PREFIX} ${new Date().toISOString()} ${level} ${message}`;
}

export const log = {
  info(message: string, meta?: unknown): void {
    if (meta === undefined) console.error(line('INFO', message));
    else console.error(line('INFO', message), meta);
  },
  warn(message: string, meta?: unknown): void {
    if (meta === undefined) console.error(line('WARN', message));
    else console.error(line('WARN', message), meta);
  },
  error(message: string, meta?: unknown): void {
    if (meta === undefined) console.error(line('ERROR', message));
    else console.error(line('ERROR', message), meta);
  },
};
