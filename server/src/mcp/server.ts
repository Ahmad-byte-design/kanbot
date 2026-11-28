import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { registerProjectTools } from './tools/projects.js';
import { registerTodoTools } from './tools/todos.js';
import { resolveActingUser, type GetActingUser } from './utils/context.js';
import { log } from './utils/logger.js';

export const SERVER_NAME = 'kanbot';
export const SERVER_VERSION = '1.0.0';

export const SERVER_INSTRUCTIONS = [
  'Kanbot is a personal project and task tracker.',
  'Projects own board columns (statuses) and todos. Todo keys look like "KAN-12".',
  'Use list_projects / get_project to discover project ids, then list_todos with a projectId.',
  'create_todo requires a projectId; update_todo and delete_todo use the todo id.',
  'delete_project and delete_todo require confirm=true and are irreversible.',
  'Only the owner of a project can create, update or delete it; group members have read access.',
].join('\n');

/**
 * Build the MCP server and register the 10 Kanbot tools.
 *
 * STDIO mode uses the default env-selected account. Streamable HTTP mode passes
 * a resolver bound to the user in the request JWT, so every session acts as the
 * authenticated Kanbot account.
 */
export function createMcpServer(getUser: GetActingUser = resolveActingUser): McpServer {
  const server = new McpServer(
    { name: SERVER_NAME, version: SERVER_VERSION },
    { instructions: SERVER_INSTRUCTIONS },
  );
  registerProjectTools(server, getUser);
  registerTodoTools(server, getUser);
  return server;
}

/**
 * Explicit factory name for the remote transport. Returns a brand-new server
 * so every Streamable HTTP session has isolated JSON-RPC state while using the
 * acting user supplied by that session.
 */
export const createKanbotMcpServer = createMcpServer;

/** Start serving MCP over stdin/stdout (local Claude Desktop transport). */
export async function startStdioServer(): Promise<McpServer> {
  const server = createMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);

  try {
    const user = resolveActingUser();
    log.info(`Kanbot MCP server ready on stdio (acting as ${user.email}).`);
  } catch (err) {
    // Keep serving: individual tools return a clear error the client can show.
    log.warn(
      `Acting user could not be resolved yet: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
  return server;
}
