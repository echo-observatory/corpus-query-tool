import { createReadStream } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";

import { createEngine } from "@corpus-query-tool/engine";
import { type EngineHost, MANIFEST_PATH, type Manifest } from "@corpus-query-tool/engine-api";

import type { LoadedRelease } from "./index";

/**
 * Loads a release folder, with the engine embedded in this server (Mode A).
 */
export async function loadRelease(folder: string): Promise<LoadedRelease> {
  const text = await readFile(join(folder, MANIFEST_PATH), "utf8").catch((error) => {
    if (error.code !== "ENOENT") throw error;
    throw new Error(
      `"${folder}" is not a release folder: it has no ${MANIFEST_PATH}. Build it again with build-release.`,
    );
  });
  const manifest: Manifest = JSON.parse(text);

  const host: EngineHost = {
    manifest,
    readFile: async (path) =>
      Readable.toWeb(createReadStream(join(folder, path))) as ReadableStream<Uint8Array<ArrayBuffer>>,
  };

  return { manifest, engine: await createEngine(host), folder };
}
