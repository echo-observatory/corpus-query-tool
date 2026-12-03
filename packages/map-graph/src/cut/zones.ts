import type { CellId, ZoneId } from "../types";
import type { DensityGrid } from "./density";

// Zone of the cells that are too far from any point.
export const NO_ZONE: ZoneId = -1;

export interface ZoneGrid {
  // Flat matrix of the zone of each cell, or NO_ZONE
  cellZones: Int32Array;
  // Density at the peak of each zone
  peaks: Map<ZoneId, number>;
}

// The cells around a cell, diagonals included.
function neighborsOf(cell: CellId, size: number): CellId[] {
  const cellRow = Math.floor(cell / size);
  const cellColumn = cell % size;

  const neighbors: CellId[] = [];
  for (let row = cellRow - 1; row <= cellRow + 1; row++) {
    for (let column = cellColumn - 1; column <= cellColumn + 1; column++) {
      const isInGrid = row >= 0 && row < size && column >= 0 && column < size;
      const neighbor = row * size + column;
      if (isInGrid && neighbor !== cell) neighbors.push(neighbor);
    }
  }
  return neighbors;
}

/**
 * Finds the zones: each density peak gives one, made of all the cells that lead
 * to this peak when always moving to the densest neighbor. This is known as a
 * watershed algorithm.
 *
 * Visits cells from the densest to the least dense. A cell that touches visited
 * cells joins the zone of the densest one. Otherwise, it is a new peak.
 */
export function findZones({ size, density }: DensityGrid): ZoneGrid {
  const cells: CellId[] = [];
  for (let cell = 0; cell < density.length; cell++) {
    if (density[cell] > 0) cells.push(cell);
  }
  cells.sort((a, b) => density[b] - density[a]);

  const cellZones = new Int32Array(density.length).fill(NO_ZONE);
  const peaks = new Map<ZoneId, number>();
  for (const cell of cells) {
    let densest: CellId | null = null;
    for (const neighbor of neighborsOf(cell, size)) {
      const isVisited = cellZones[neighbor] !== NO_ZONE;
      if (isVisited && (densest === null || density[neighbor] > density[densest])) densest = neighbor;
    }

    if (densest === null) {
      const zone = peaks.size;
      cellZones[cell] = zone;
      peaks.set(zone, density[cell]);
    } else {
      cellZones[cell] = cellZones[densest];
    }
  }
  return { cellZones, peaks };
}
