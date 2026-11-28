// Import MCP first so its env bootstrap runs before config/env and the store.
import { createMcpHandler, MCP_HTTP_PATH } from './mcp/http.js';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { db } from './db/store.js';
import { attachPresence, closePresence } from './realtime/presence.js';
import { createServer } from 'node:http';
import { log } from './mcp/utils/logger.js';

const expressApp = createApp();
const mcp = createMcpHandler({ apiKey: process.env.KANBOT_MCP_API_KEY?.trim() ?? '' });

const server = createServer((req, res) => {
  let pathname: string;
  try {
    pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
  } catch {
    expressApp(req, res);
    return;
  }

  if (pathname === MCP_HTTP_PATH || pathname === `${MCP_HTTP_PATH}/`) {
    void mcp.handle(req, res).catch((err: unknown) => {
      log.error(
        `Error handling MCP request ${req.method ?? ''} ${req.url ?? ''}: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
      if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end();
    });
    return;
  }

  expressApp(req, res);
});

attachPresence(server);

server.listen(env.PORT, () => {
  console.log(`Kanbot API listening on http://localhost:${env.PORT}/api`);
  console.log(`  CORS origin(s): ${env.clientOrigins.join(', ')}`);
  console.log(`  Presence:       ws://localhost:${env.PORT}/api/presence`);
  console.log(`  MCP:            http://localhost:${env.PORT}${MCP_HTTP_PATH}`);
  console.log(`  AI assistant:   ${env.aiEnabled ? `${env.AI_MODEL} via ${env.AI_BASE_URL}` : 'mock (set AI_API_KEY in .env for a real model)'}`);
});

async function shutdown() {
  closePresence();
  await mcp.close();
  server.close();
  await db.flush();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
