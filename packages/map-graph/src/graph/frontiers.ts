import type { Border } from "../cut/borders";
import { addFrontier } from "../links";
import type { ZoneGraph, ZoneId, ZoneName } from "../types";
import { round } from "./utils";

/**
 * Links the zones of one level that touch.
 */
export function addFrontierLinks(graph: ZoneGraph, frontiers: Border[], names: Map<ZoneId, ZoneName>): void {
  for (const { a, b, ratio } of frontiers) {
    addFrontier(graph, names.get(a)!, names.get(b)!, round(ratio * 100, 0));
  }
}
