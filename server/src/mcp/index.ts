#!/usr/bin/env node
/**
 * Local MCP entry point for Claude Desktop.
 *
 * Transport: STDIO. Stdout is reserved for JSON-RPC; all diagnostics go to
 * stderr. Run `node dist/mcp/index.js` after `npm run build`, or
 * `npx tsx src/mcp/index.ts` during development.
 */
import { bootstrapMcpEnv } from './utils/bootstrap.js';

bootstrapMcpEnv();

// Safety net for the stdio contract: a stray console.log (ours or a
// dependency's) would otherwise corrupt the JSON-RPC stream.
console.log = (...args: unknown[]) => console.error(...args);

const { startStdioServer } = await import('./server.js');
const { log } = await import('./utils/logger.js');

process.on('uncaughtException', (err) => {
  log.error('Uncaught exception; MCP server is stopping.', err);
  process.exit(1);
});
process.on('unhandledRejection', (reason) => {
  log.error('Unhandled promise rejection; MCP server is stopping.', reason);
  process.exit(1);
});
process.on('SIGINT', () => process.exit(0));
process.on('SIGTERM', () => process.exit(0));

try {
  await startStdioServer();
} catch (err) {
  log.error('Failed to start the Kanbot MCP server.', err);
  process.exit(1);
}
