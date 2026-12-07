import { createReadStream } from "node:fs";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";
import { Readable } from "node:stream";

import { type Engine, type EngineHost, MANIFEST_PATH, type Manifest } from "@corpus-query-tool/engine-api";

import type { LoadedRelease } from "./index";

// What engine.js exports, as the contract says
export type CreateEngine = (host: EngineHost) => Promise<Engine>;

/**
 * Loads a release folder, with the given engine: the one embedded in this
 * server, or the engine.js of the release (see requireEngine).
 */
export async function loadRelease(folder: string, createEngine: CreateEngine): Promise<LoadedRelease> {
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

/**
 * The engine of a release folder, from its engine.js. require() loads this ES
 * module, which also works in a Node single executable, unlike import().
 */
export function requireEngine(folder: string): CreateEngine {
  const file = join(folder, "engine.js");
  const engine = createRequire(file)(file) as { createEngine: CreateEngine };
  return engine.createEngine;
}
