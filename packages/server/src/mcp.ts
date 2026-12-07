import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";

import { type Engine, type PublicGui, type Query, formatForAgents } from "@corpus-query-tool/engine-api";

// Some agents do not get the instructions of servers, or forget them: each tool
// also tells how to use links.
const LINK_INSTRUCTIONS = "Always give the user the links of the results you use, so that they can check them.";
const LINK_DESCRIPTION =
  "The result starts with a link, that shows it to the user in a GUI, and sometimes a public_link, that works for " +
  "anyone. Always put these links in your answer, exactly as they are, next to what you say from this result.";

/**
 * Exposes the engine's tools over MCP. Results have links if there is a GUI to
 * open them, and public links if there is a public GUI of the same release.
 */
export function createMcpServer(engine: Engine, guiUrl?: string, publicGui?: PublicGui): McpServer {
  const mcp = new McpServer(
    { name: "corpus-query-tool", version: "0.0.0" },
    { capabilities: { tools: {} }, instructions: guiUrl === undefined ? undefined : LINK_INSTRUCTIONS },
  );

  // We cannot use mcp.registerTool, it wants Zod schemas and describe() gives JSON Schemas.
  // We directly call the underlying mcp.server instead:
  mcp.server.setRequestHandler(ListToolsRequestSchema, () => ({
    tools: engine.describe().map((tool) => ({
      name: tool.name,
      description: guiUrl === undefined ? tool.description : `${tool.description}\n\n${LINK_DESCRIPTION}`,
      inputSchema: { type: "object" as const, ...tool.inputSchema },
    })),
  }));

  mcp.server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const params = (request.params.arguments ?? {}) as Query["params"];
    const response = await engine.run({ tool: request.params.name, params });
    const content = [{ type: "text", text: formatForAgents(response, guiUrl, publicGui) }];
    return response.ok ? { content } : { isError: true, content };
  });

  return mcp;
}
