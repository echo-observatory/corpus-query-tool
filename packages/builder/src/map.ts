import { stringify } from "@std/csv/stringify";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

import { buildZoneGraph, writeZoneGraph } from "@corpus-query-tool/map-graph";

import type { Snapshot } from "./snapshot";
import { readTable } from "./tables";

const COLUMNS = ["id", "x", "y", "radius", "cluster", "zones"];

/**
 * Writes the claim map, with the zones of each claim, the zone graph, and the shapes
 * of zones. Returns the ids of the claims on the map.
 */
export async function writeMap(snapshot: Snapshot, folder: string): Promise<string[]> {
  // Only the fields of claim_map that the specification defines are kept.
  const claims: { id: string; x: string; y: string; radius: string; cluster: string }[] = [];
  for await (const { claim_id, x, y, radius, cluster } of readTable(snapshot, "data/claim_map.csv")) {
    claims.push({ id: claim_id, x, y, radius, cluster });
  }

  const points = claims.map(({ id, x, y }) => ({ id, x: Number(x), y: Number(y) }));
  const { graph, pointZones, shapes } = buildZoneGraph(points);

  const rows = claims.map((claim) => ({ ...claim, zones: pointZones.get(claim.id)!.join(" ") }));
  await writeFile(join(folder, "map.csv"), stringify(rows, { columns: COLUMNS }));
  await writeFile(join(folder, "zones.gdf"), writeZoneGraph(graph));
  await writeFile(join(folder, "zone_shapes.json"), JSON.stringify(shapes) + "\n");
  return claims.map(({ id }) => id);
}
