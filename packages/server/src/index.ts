import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import type { Engine, Manifest } from "@corpus-query-tool/engine-api";

import { createMcpServer } from "./mcp";
import { checkPublicUrl } from "./public";
import { startWebServer } from "./web";

export { type ReleaseFiles, extractRelease, getCacheFolder } from "./cache";
export { getPinnedRelease } from "./download";
export { type CreateEngine, loadRelease, requireEngine } from "./release";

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
export async function startServer({ release, publicUrl }: ServerOptions): Promise<void> {
  const { guiUrl } = await startWebServer(release);
  // eslint-disable-next-line no-console
  console.error(`GUI: ${guiUrl}`);
  const publicGui = publicUrl === undefined ? undefined : await checkPublicUrl(publicUrl, release);
  await createMcpServer(release.engine, guiUrl, publicGui).connect(new StdioServerTransport());
}
