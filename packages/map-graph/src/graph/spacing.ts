import type { Point, PointId } from "../types";
import { getDistance, getMedian } from "./utils";

export interface SpacingSettings {
  // The spacing of a point is its distance to its nth closest neighbor
  spacingNeighbor: number;
}

const DEFAULT_SPACING_SETTINGS: SpacingSettings = {
  spacingNeighbor: 5,
};

// Distance to the nth closest neighbor, or to the furthest one if there are
// fewer neighbors.
function getNeighborDistance(point: Point, points: Point[], n: number): number {
  // The n smallest distances, in ascending order
  const closest: number[] = [];
  for (const other of points) {
    if (other === point) continue;

    const distance = getDistance(point, other);
    if (closest.length === n && distance >= closest[n - 1]) continue;

    if (closest.length === n) closest.pop();
    const index = closest.findIndex((d) => d > distance);
    closest.splice(index === -1 ? closest.length : index, 0, distance);
  }
  return closest.at(-1) ?? 0;
}

/**
 * Measures how far each point is from its neighbors, compared with the median
 * of all points: 1 is typical, lower is denser.
 */
export function computeSpacings(points: Point[], optSettings: Partial<SpacingSettings> = {}): Map<PointId, number> {
  const { spacingNeighbor } = { ...DEFAULT_SPACING_SETTINGS, ...optSettings };

  const distances = new Map<PointId, number>();
  for (const point of points) {
    distances.set(point.id, getNeighborDistance(point, points, spacingNeighbor));
  }

  // The median is 0 when most points are at the same position.
  const typical = getMedian([...distances.values()]) || 1;

  const spacings = new Map<PointId, number>();
  for (const [id, distance] of distances) spacings.set(id, distance / typical);
  return spacings;
}
