import type { ZoneGraph } from "./types";

// Levels are numbered from 0, for the whole map. Each one zooms in by the
// square root of 2: 1, 1.4, 2, 2.8, 4...
export function getLevelZoom(index: number): number {
  return 2 ** (index / 2);
}

// "A" for the whole map, then "B", "C"...
export function getLevelName(index: number): string {
  return String.fromCharCode("A".charCodeAt(0) + index);
}

/**
 * Finds the level to show at a given zoom: the closest one that is not above it.
 */
export function findLevel(graph: ZoneGraph, zoom: number): string {
  let index = 0;
  // Each level has at least one zone: the first one tells whether it exists.
  while (getLevelZoom(index + 1) <= zoom && graph.hasNode(`${getLevelName(index + 1)}1`)) index++;
  return getLevelName(index);
}
