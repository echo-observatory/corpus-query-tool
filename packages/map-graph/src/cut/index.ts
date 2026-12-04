import type { Point, PointId, ZoneId } from "../types";
import { type DensityGridSettings, computeDensity } from "./density";
import { type Frontier, type FrontiersSettings, findFrontiers } from "./frontiers";
import { type FrontierLine, traceFrontiers } from "./lines";
import { type MergeSettings, mergeSmallZones } from "./merge";
import { findZones } from "./zones";

export type CutSettings = DensityGridSettings & MergeSettings & FrontiersSettings;

export interface Cut {
  pointZones: Map<PointId, ZoneId>;
  // Borders between the zones that really touch
  frontiers: Frontier[];
  // How to draw them
  lines: FrontierLine[];
  // Distance of the blur of the density, in map coordinates
  bandwidth: number;
  // Highest density of the map
  maxDensity: number;
}

/**
 * Cuts the map into zones, at one zoom level. Each point is in one zone.
 *
 * 1. Compute the density of points over the map (density.ts).
 * 2. Find the density peaks: each one gives a zone (zones.ts).
 * 3. Merge the smallest zones into their neighbors (merge.ts), looking at the
 *    borders between them (borders.ts).
 * 4. Find which zones really touch (frontiers.ts), and where (lines.ts).
 *
 * Points must be in map coordinates (../coordinates.ts).
 */
export function cutZones(points: Point[], zoom: number, settings: Partial<CutSettings> = {}): Cut {
  const densityGrid = computeDensity(points, zoom, settings);
  const zoneGrid = mergeSmallZones(densityGrid, findZones(densityGrid), settings);

  const pointZones = new Map<PointId, ZoneId>();
  for (const [point, cell] of densityGrid.pointCells) pointZones.set(point, zoneGrid.cellZones[cell]);

  const frontiers = findFrontiers(densityGrid, zoneGrid, settings);
  return {
    pointZones,
    frontiers,
    lines: traceFrontiers(frontiers, densityGrid.cellSide),
    bandwidth: densityGrid.cellSide * densityGrid.cellsPerBandwidth,
    maxDensity: densityGrid.density.reduce((max, density) => Math.max(max, density), 0),
  };
}
