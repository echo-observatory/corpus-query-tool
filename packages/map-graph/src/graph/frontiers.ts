import type { Border } from "../cut/borders";
import type { ZoneGraph, ZoneId, ZoneName } from "../types";
import { round } from "./utils";

/**
 * Links the zones of one level that touch.
 */
export function addFrontierLinks(graph: ZoneGraph, frontiers: Border[], names: Map<ZoneId, ZoneName>): void {
  for (const { a, b, ratio } of frontiers) {
    const nameA = names.get(a)!;
    const nameB = names.get(b)!;
    // With an explicit key, since the default ones are random.
    graph.addUndirectedEdgeWithKey(`${nameA}-${nameB}`, nameA, nameB, {
      type: "frontier",
      density: round(ratio * 100, 0),
    });
  }
}
