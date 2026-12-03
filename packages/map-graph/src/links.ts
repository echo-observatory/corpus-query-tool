import type { ZoneGraph, ZoneName } from "./types";

// Links have explicit keys, since the default ones are random.

export function addFrontier(graph: ZoneGraph, a: ZoneName, b: ZoneName, density: number): void {
  graph.addUndirectedEdgeWithKey(`${a}-${b}`, a, b, { type: "frontier", density });
}

export function addParent(graph: ZoneGraph, zone: ZoneName, parent: ZoneName, share: number): void {
  graph.addDirectedEdgeWithKey(`${zone}->${parent}`, zone, parent, { type: "parent", share });
}
