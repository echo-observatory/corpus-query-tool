import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { type Server, createServer } from "node:http";

import type { LoadedRelease } from "./index";
import { createMcpServer } from "./mcp";

export interface DevServerOptions {
  release: LoadedRelease;
  // 0 picks a free port.
  port: number;
  // The GUI that the links of results open. Without it, results have no links.
  guiUrl?: string;
}

/**
 * Serves MCP over HTTP, at http://127.0.0.1:<port>/mcp. For development only.
 */
export async function startDevServer({ release, port, guiUrl }: DevServerOptions): Promise<Server> {
  const server = createServer(async (req, res) => {
    if (req.url !== "/mcp") {
      res.writeHead(404).end();
      return;
    }

    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    const mcp = createMcpServer(release.engine, guiUrl);
    res.on("close", () => {
      void transport.close();
      void mcp.close();
    });

    try {
      await mcp.connect(transport);
      await transport.handleRequest(req, res);
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error(error);
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  });

  await new Promise<void>((resolve, reject) => {
    // Such as a port that is already used
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  return server;
}
