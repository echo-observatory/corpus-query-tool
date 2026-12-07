import { type ReleaseEngine, type ToolResponse, createEngine } from "@corpus-query-tool/engine";
import { type EngineHost, MANIFEST_PATH, type Manifest } from "@corpus-query-tool/engine-api";
import type { ZoneShapes } from "@corpus-query-tool/map-graph";

import { getClusterColors } from "./clusterColors";

export interface Release {
  manifest: Manifest;
  engine: ReleaseEngine;
  // These are not from the engine: only the GUI needs them.
  zoneShapes: ZoneShapes;
  clusterColors: Map<number, string>;
}

// A success of map_claims
export type MapResponse = Extract<ToolResponse<"map_claims">, { ok: true }>;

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

  const [engine, shapesFile] = await Promise.all([createEngine(host), host.readFile("data/zone_shapes.json")]);
  return {
    manifest,
    engine,
    zoneShapes: await new Response(shapesFile).json(),
    clusterColors: getClusterColors(engine.map.points.values()),
  };
}
