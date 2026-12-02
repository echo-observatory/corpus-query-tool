import { createReadStream } from "node:fs";
import { join } from "node:path";
import { Readable } from "node:stream";

import { createEngine } from "@corpus-query-tool/engine";
import type { EngineHost, Manifest } from "@corpus-query-tool/engine-api";

import type { LoadedRelease } from "./index";

/**
 * Loads a release folder, with the engine embedded in this server (Mode A).
 */
export async function loadRelease(folder: string): Promise<LoadedRelease> {
  // TODO: read the release manifest, once the builder writes it
  const manifest: Manifest = {
    engine_api_version: "0.0.0",
    corpus: { id: "unknown", name: "unknown", version: "0" },
    files: [],
    release_hash: "unknown",
  };

  const host: EngineHost = {
    manifest,
    readFile: async (path) =>
      Readable.toWeb(createReadStream(join(folder, path))) as ReadableStream<Uint8Array<ArrayBuffer>>,
  };

  return { manifest, engine: await createEngine(host), folder };
}
