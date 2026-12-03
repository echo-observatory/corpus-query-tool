import type { Point, PointId, ZoneAttributes } from "../types";
import { getDistance, getMedian, round } from "./utils";

export interface MeasuresSettings {
  // Share of the points of a zone that make its core, the densest first
  coreShare: number;
  // The core has at least this number of points
  minCorePoints: number;
}

const DEFAULT_MEASURES_SETTINGS: MeasuresSettings = {
  coreShare: 0.25,
  minCorePoints: 3,
};

/**
 * Finds the point with the smallest total distance to the others. Unlike the
 * barycenter, it is always inside the zone.
 */
function findCenter(points: Point[]): Point {
  let center = points[0];
  let smallest = Infinity;
  for (const point of points) {
    let total = 0;
    for (const other of points) total += getDistance(point, other);
    if (total < smallest) {
      center = point;
      smallest = total;
    }
  }
  return center;
}

/**
 * Measures a zone, from its points and the spacing of each point.
 */
export function measureZone(
  points: Point[],
  spacings: Map<PointId, number>,
  optSettings: Partial<MeasuresSettings> = {},
): Omit<ZoneAttributes, "level"> {
  const { coreShare, minCorePoints } = { ...DEFAULT_MEASURES_SETTINGS, ...optSettings };

  const center = findCenter(points);
  const distances = points.map((point) => getDistance(center, point));

  const zoneSpacings = points.map((point) => spacings.get(point.id)!).sort((a, b) => a - b);
  const corePoints = Math.max(minCorePoints, Math.floor(points.length * coreShare));

  return {
    x: round(center.x, 1),
    y: round(center.y, 1),
    radius: round(getMedian(distances), 1),
    points: points.length,
    spacing: round(getMedian(zoneSpacings), 2),
    spacing_core: round(getMedian(zoneSpacings.slice(0, corePoints)), 2),
  };
}
