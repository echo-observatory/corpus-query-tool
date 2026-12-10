import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";

import { type Engine, type PublicGui, type Query, formatForAgents } from "@corpus-query-tool/engine-api";
import { version } from "@corpus-query-tool/server/package.json";

// Some agents do not get the instructions of servers, or forget them: each tool
// also tells how to use links.
const LINK_INSTRUCTIONS = "Always give the user the links of the results you use, so that they can check them.";
const LINK_DESCRIPTION =
  "The result starts with a link, that shows it to the user in a GUI, and sometimes a public_link, that works for " +
  "anyone. Always put these links in your answer, exactly as they are, next to what you say from this result.";

// Mode B only: the pinned release changes only when the user asks, so that a
// corpus never changes under an agent without notice.
const UPDATE_TOOL = {
  name: "update_corpus",
  description:
    "Downloads the release of the corpus that its public URL serves now, for the next start of this server. " +
    "Call it only when the user asks to update the corpus.",
  inputSchema: { type: "object" as const, properties: {} },
};
const UPDATE_INSTRUCTIONS =
  `The public URL of this corpus serves another release than the one in use. Tell the user, and offer to ` +
  `update the corpus with ${UPDATE_TOOL.name}.`;

/**
 * The update of the release that Mode B pins to its public URL.
 */
export interface CorpusUpdate {
  // The release in use
  release: string;
  // The release that the public URL serves, if it is another one
  otherRelease?: string;
  // Downloads and pins the release that the public URL serves. Returns its hash.
  pin(): Promise<string>;
}

async function runUpdate(update: CorpusUpdate): Promise<string> {
  const release = await update.pin();
  if (release === update.release) return "The corpus is up to date.";
  return (
    `The new release of the corpus (${release}) is downloaded. Tell the user to restart the AI app, or to turn ` +
    `this server off and on, to use it.`
  );
}

/**
 * Exposes the engine's tools over MCP. Results have links if there is a GUI to
 * open them, and public links if there is a public GUI of the same release.
 * With an update, it also exposes the update tool.
 */
export function createMcpServer(
  engine: Engine,
  guiUrl?: string,
  publicGui?: PublicGui,
  update?: CorpusUpdate,
): McpServer {
  const instructions = [];
  if (guiUrl !== undefined) instructions.push(LINK_INSTRUCTIONS);
  if (update?.otherRelease !== undefined) instructions.push(UPDATE_INSTRUCTIONS);

  const mcp = new McpServer(
    { name: "corpus-query-tool", version },
    { capabilities: { tools: {} }, instructions: instructions.length > 0 ? instructions.join("\n\n") : undefined },
  );

  // We cannot use mcp.registerTool, it wants Zod schemas and describe() gives JSON Schemas.
  // We directly call the underlying mcp.server instead:
  mcp.server.setRequestHandler(ListToolsRequestSchema, () => {
    const tools = engine.describe().map((tool) => ({
      name: tool.name,
      description: guiUrl === undefined ? tool.description : `${tool.description}\n\n${LINK_DESCRIPTION}`,
      inputSchema: { type: "object" as const, ...tool.inputSchema },
    }));
    return { tools: update === undefined ? tools : [...tools, UPDATE_TOOL] };
  });

  mcp.server.setRequestHandler(CallToolRequestSchema, async (request) => {
    if (update !== undefined && request.params.name === UPDATE_TOOL.name) {
      try {
        return { content: [{ type: "text", text: await runUpdate(update) }] };
      } catch (error) {
        return { isError: true, content: [{ type: "text", text: (error as Error).message }] };
      }
    }

    const params = (request.params.arguments ?? {}) as Query["params"];
    const response = await engine.run({ tool: request.params.name, params });
    const content = [{ type: "text", text: formatForAgents(response, guiUrl, publicGui) }];
    return response.ok ? { content } : { isError: true, content };
  });

  return mcp;
}
