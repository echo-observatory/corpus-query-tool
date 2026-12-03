import type { PointId, ZoneGraph, ZoneName } from "../types";
import { round } from "./utils";

/**
 * Counts the points that each zone shares with the zones of the previous
 * level.
 */
function countSharedPoints(pointZones: Map<PointId, ZoneName[]>): Map<ZoneName, Map<ZoneName, number>> {
  const shared = new Map<ZoneName, Map<ZoneName, number>>();
  for (const zones of pointZones.values()) {
    for (let level = 1; level < zones.length; level++) {
      const zone = zones[level];
      const candidate = zones[level - 1];
      const counts = shared.get(zone) ?? new Map<ZoneName, number>();
      counts.set(candidate, (counts.get(candidate) ?? 0) + 1);
      shared.set(zone, counts);
    }
  }
  return shared;
}

/**
 * Links each zone to its parent: the zone of the previous level that holds
 * most of its points. Between equal candidates, the one that holds the lowest
 * point id wins, as points are sorted by id.
 */
export function addParentLinks(graph: ZoneGraph, pointZones: Map<PointId, ZoneName[]>): void {
  for (const [zone, counts] of countSharedPoints(pointZones)) {
    let parent: ZoneName | null = null;
    let most = 0;
    for (const [candidate, count] of counts) {
      if (count > most) {
        parent = candidate;
        most = count;
      }
    }

    const share = round((most / graph.getNodeAttribute(zone, "points")) * 100, 0);
    // With an explicit key, since the default ones are random.
    graph.addDirectedEdgeWithKey(`${zone}->${parent}`, zone, parent, { type: "parent", share });
  }
}
