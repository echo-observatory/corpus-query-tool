import { type ReleaseEngine, createEngine } from "@corpus-query-tool/engine";
import type { EngineHost, Manifest } from "@corpus-query-tool/engine-api";

/**
 * Loads the engine on the release the GUI is served with: its files are
 * fetched relative to the page.
 */
export async function loadEngine(): Promise<ReleaseEngine> {
  // TODO: read the release manifest, once the builder writes it
  const manifest: Manifest = {
    engine_api_version: "0.0.0",
    corpus: { id: "unknown", name: "unknown", version: "0" },
    files: [],
    release_hash: "unknown",
  };

  const host: EngineHost = {
    manifest,
    readFile: async (path) => {
      const response = await fetch(path);
      if (!response.ok || !response.body) {
        throw new Error(`Cannot read "${path}" (HTTP ${response.status}).`);
      }
      return response.body;
    },
  };

  return createEngine(host);
}
