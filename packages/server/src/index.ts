import type { Engine, Manifest } from "@corpus-query-tool/engine-api";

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

export async function startServer(_options: ServerOptions): Promise<void> {
  throw new Error("Not implemented yet.");
}
