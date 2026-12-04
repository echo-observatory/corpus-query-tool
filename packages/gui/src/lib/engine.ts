import { type ReleaseEngine, type ToolResponse, createEngine } from "@corpus-query-tool/engine";
import type { EngineHost, Manifest } from "@corpus-query-tool/engine-api";
import type { ZoneShapes } from "@corpus-query-tool/map-graph";

import { getClusterColors } from "./clusterColors";

export interface Release {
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

  const [engine, shapesFile] = await Promise.all([createEngine(host), host.readFile("data/zone_shapes.json")]);
  return {
    engine,
    zoneShapes: await new Response(shapesFile).json(),
    clusterColors: getClusterColors(engine.map.points.values()),
  };
}
