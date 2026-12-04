import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import type { Engine, Manifest } from "@corpus-query-tool/engine-api";

import { createMcpServer } from "./mcp";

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
 * Runs the MCP server over STDIO, as AI apps start it. Nothing else may
 * write to stdout.
 */
// TODO: local web server (then results can have links), public URL
export async function startServer({ release }: ServerOptions): Promise<void> {
  await createMcpServer(release.engine).connect(new StdioServerTransport());
}
