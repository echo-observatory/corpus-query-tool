import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import type { Engine, Manifest } from "@corpus-query-tool/engine-api";

import { createMcpServer } from "./mcp";
import { startWebServer } from "./web";

export { loadRelease } from "./release";

// A release, ready to serve: from Mode A's embedded folder, or Mode B's cache.
export interface LoadedRelease {
  manifest: Manifest;
  engine: Engine;
  // Folder holding the release files, served by the local web server.
  folder: string;
}

export interface ServerOptions {
  release: LoadedRelease;
  publicUrl?: string;
}

/**
 * Runs the MCP server over STDIO, as AI apps start it, and the local web server
 * that shows its results. Nothing else may write to stdout.
 */
// TODO: public URL
export async function startServer({ release }: ServerOptions): Promise<void> {
  const { guiUrl } = await startWebServer(release);
  // eslint-disable-next-line no-console
  console.error(`GUI: ${guiUrl}`);
  await createMcpServer(release.engine, guiUrl).connect(new StdioServerTransport());
}
