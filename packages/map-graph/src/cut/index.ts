import type { Point, PointId, ZoneId } from "../types";
import { type DensityGridSettings, computeDensity } from "./density";
import { type MergeSettings, mergeSmallZones } from "./merge";
import { findZones } from "./zones";

export type CutSettings = DensityGridSettings & MergeSettings;

/**
 * Cuts the map into zones, at one zoom level. Each point is in one zone.
 *
 * 1. Compute the density of points over the map (density.ts).
 * 2. Find the density peaks: each one gives a zone (zones.ts).
 * 3. Merge the smallest zones into their neighbors (merge.ts), looking at the
 *    borders between them (borders.ts).
 *
 * Points must be in map coordinates (../coordinates.ts).
 */
export function cutZones(points: Point[], zoom: number, settings: Partial<CutSettings> = {}): Map<PointId, ZoneId> {
  const densityGrid = computeDensity(points, zoom, settings);
  const zoneGrid = mergeSmallZones(densityGrid, findZones(densityGrid), settings);

  const pointZones = new Map<PointId, ZoneId>();
  for (const [point, cell] of densityGrid.pointCells) pointZones.set(point, zoneGrid.cellZones[cell]);
  return pointZones;
}
