import type { CellId, ZoneId } from "../types";
import type { DensityGrid } from "./density";
import { NO_ZONE, type ZoneGrid } from "./zones";

export interface Border {
  // The two zones
  a: ZoneId;
  b: ZoneId;
  // Highest density of the border
  maxDensity: number;
  // maxDensity, divided by the lower of the two peak densities
  ratio: number;
}

/**
 * Calls the callback for each side between two cells of different zones, with
 * these zones, always in the same order, and the density there.
 */
export function forEachBorderSide(
  { size, density }: DensityGrid,
  { cellZones }: ZoneGrid,
  callback: (a: ZoneId, b: ZoneId, density: number) => void,
): void {
  function visitSide(cell1: CellId, cell2: CellId) {
    const zone1 = cellZones[cell1];
    const zone2 = cellZones[cell2];
    if (zone1 === zone2 || zone1 === NO_ZONE || zone2 === NO_ZONE) return;

    callback(Math.min(zone1, zone2), Math.max(zone1, zone2), Math.min(density[cell1], density[cell2]));
  }

  // Comparing each cell with the next ones is enough to see all borders.
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const cell = row * size + column;
      if (column + 1 < size) visitSide(cell, cell + 1);
      if (row + 1 < size) visitSide(cell, cell + size);
    }
  }
}

/**
 * Finds the border between each pair of zones that touch. A ratio close to 1
 * means that there is no clear dip in density between the zones.
 */
export function findBorders(densityGrid: DensityGrid, zoneGrid: ZoneGrid): Border[] {
  const { peaks } = zoneGrid;
  const borders = new Map<string, Border>();
  forEachBorderSide(densityGrid, zoneGrid, (a, b, density) => {
    const key = `${a} ${b}`;
    const known = borders.get(key);
    if (!known || density > known.maxDensity) {
      const ratio = density / Math.min(peaks.get(a)!, peaks.get(b)!);
      borders.set(key, { a, b, maxDensity: density, ratio });
    }
  });
  return [...borders.values()];
}
