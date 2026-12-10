import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

import type { Engine, Manifest } from "@corpus-query-tool/engine-api";
import { version } from "@corpus-query-tool/server/package.json";

import { type CorpusUpdate, createMcpServer } from "./mcp";
import { type PublicCheck, checkPublicUrl } from "./public";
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
  // Mode B: downloads and pins the release that the public URL serves, and
  // returns its hash. It is then exposed as a tool.
  pin?: () => Promise<string>;
}

/**
 * Runs the MCP server over STDIO, as AI apps start it, and the local web server
 * that shows its results. Nothing else may write to stdout.
 */
export async function startServer({ release, publicUrl, pin }: ServerOptions): Promise<void> {
  // In the logs of the AI app: tells an outdated server or release apart.
  // eslint-disable-next-line no-console
  console.error(`corpus-query-tool server ${version}, release ${release.manifest.release_hash}`);
  const { guiUrl } = await startWebServer(release);
  // eslint-disable-next-line no-console
  console.error(`GUI: ${guiUrl}`);
  const { gui, otherRelease }: PublicCheck = publicUrl === undefined ? {} : await checkPublicUrl(publicUrl, release);
  const update: CorpusUpdate | undefined =
    pin === undefined ? undefined : { release: release.manifest.release_hash, otherRelease, pin };
  await createMcpServer(release.engine, guiUrl, gui, update).connect(new StdioServerTransport());
}
