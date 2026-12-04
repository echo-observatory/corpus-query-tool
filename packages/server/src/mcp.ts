import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";

import { type Engine, type Query, formatForAgents } from "@corpus-query-tool/engine-api";

const LINK_INSTRUCTIONS =
  "Each result has a link, that opens the same query in a GUI. " +
  "Always give the user the links of the results you use, exactly as they are, so that they can check them.";

/**
 * Exposes the engine's tools over MCP. Results have links if there is a GUI to
 * open them.
 */
export function createMcpServer(engine: Engine, guiUrl?: string): McpServer {
  const mcp = new McpServer(
    { name: "corpus-query-tool", version: "0.0.0" },
    { capabilities: { tools: {} }, instructions: guiUrl === undefined ? undefined : LINK_INSTRUCTIONS },
  );

  // We cannot use mcp.registerTool, it wants Zod schemas and describe() gives JSON Schemas.
  // We directly call the underlying mcp.server instead:
  mcp.server.setRequestHandler(ListToolsRequestSchema, () => ({
    tools: engine.describe().map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: { type: "object" as const, ...tool.inputSchema },
    })),
  }));

  mcp.server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const params = (request.params.arguments ?? {}) as Query["params"];
    const response = await engine.run({ tool: request.params.name, params });
    const content = [{ type: "text", text: formatForAgents(response, guiUrl) }];
    return response.ok ? { content } : { isError: true, content };
  });

  return mcp;
}
