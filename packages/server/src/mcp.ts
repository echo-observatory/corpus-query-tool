import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";

import type { Engine, Query } from "@corpus-query-tool/engine-api";

/**
 * Exposes the engine's tools over MCP.
 */
export function createMcpServer(engine: Engine): McpServer {
  const mcp = new McpServer({ name: "corpus-query-tool", version: "0.0.0" }, { capabilities: { tools: {} } });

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
    if (!response.ok) {
      return { isError: true, content: [{ type: "text", text: response.error }] };
    }
    // Only these fields: the engine also returns the ids of all selected
    // claims, which are for the GUI.
    // TODO: add the local and public links
    const text = JSON.stringify({ query: response.query, result: response.result });
    return { content: [{ type: "text", text }] };
  });

  return mcp;
}
