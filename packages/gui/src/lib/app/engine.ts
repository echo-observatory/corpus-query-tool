import { type ReleaseEngine, type ToolResponse, createEngine } from "@corpus-query-tool/engine";
import { type EngineHost, LOCAL_SERVER_PATH, MANIFEST_PATH, type Manifest } from "@corpus-query-tool/engine-api";
import type { ZoneShapes } from "@corpus-query-tool/map-graph";

import { getClusterColors } from "./clusterColors";

export interface Release {
  manifest: Manifest;
  // What the corpus is about, if its snapshot says it
  description: string | null;
  // Whether a local MCP server serves the page (Mode A or B)
  local: boolean;
  engine: ReleaseEngine;
  // These are not from the engine: only the GUI needs them.
  zoneShapes: ZoneShapes;
  clusterColors: Map<number, string>;
}

// A success of claims_map
export type MapResponse = Extract<ToolResponse<"claims_map">, { ok: true }>;

// Only the local server serves this file: elsewhere, it is missing, or another
// page (such as index.html in dev).
async function isLocal(): Promise<boolean> {
  try {
    const response = await fetch(LOCAL_SERVER_PATH);
    return response.ok && (await response.json()).local === true;
  } catch {
    return false;
  }
}

/**
 * Loads the release the GUI is served with: its files are fetched relative to
 * the page.
 */
export async function loadRelease(): Promise<Release> {
  const readFile = async (path: string) => {
    const response = await fetch(path);
    if (!response.ok || !response.body) {
      throw new Error(`Cannot read "${path}" (HTTP ${response.status}).`);
    }
    return response.body;
  };
  const manifest: Manifest = await new Response(await readFile(MANIFEST_PATH)).json();
  const host: EngineHost = { manifest, readFile };

  const [engine, shapesFile, corpusFile, local] = await Promise.all([
    createEngine(host),
    host.readFile("data/zone_shapes.json"),
    host.readFile("data/corpus.json"),
    isLocal(),
  ]);
  // Releases built before descriptions have none.
  const { description = null } = (await new Response(corpusFile).json()) as { description?: string | null };
  return {
    manifest,
    description,
    local,
    engine,
    zoneShapes: await new Response(shapesFile).json(),
    clusterColors: getClusterColors(engine.map.points.values()),
  };
}
