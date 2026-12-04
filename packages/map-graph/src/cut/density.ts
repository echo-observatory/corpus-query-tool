import type { CellId, Point, PointId } from "../types";

export interface DensityGridSettings {
  // Distance of the blur (the sigma of a Gaussian), as a share of the side of
  // the view
  bandwidth: number;
  // Precision of the grid
  cellsPerBandwidth: number;
  // Distance up to which a point counts, in bandwidths
  reach: number;
}

const DEFAULT_DENSITY_GRID_SETTINGS: DensityGridSettings = {
  bandwidth: 0.053,
  cellsPerBandwidth: 4,
  reach: 4,
};

export interface DensityGrid {
  size: number;
  // In map coordinates
  cellSide: number;
  cellsPerBandwidth: number;
  // Flat matrix of the density of each cell
  density: Float64Array;
  // Cell of each point
  pointCells: Map<PointId, CellId>;
}

// Weight of a point, depending on its distance in cells.
function blurWeight(distance: number, { cellsPerBandwidth }: DensityGridSettings): number {
  const ratio = distance / cellsPerBandwidth;
  return Math.exp(-(ratio * ratio) / 2);
}

function blurRows(values: Float64Array, size: number, settings: DensityGridSettings): Float64Array {
  const { cellsPerBandwidth, reach } = settings;
  const reachInCells = Math.ceil(reach * cellsPerBandwidth);
  const blurred = new Float64Array(values.length);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const value = values[row * size + column];
      if (value === 0) continue;

      const first = Math.max(0, column - reachInCells);
      const last = Math.min(size - 1, column + reachInCells);
      for (let target = first; target <= last; target++) {
        blurred[row * size + target] += value * blurWeight(target - column, settings);
      }
    }
  }
  return blurred;
}

// Swaps rows and columns.
function transpose(values: Float64Array, size: number): Float64Array {
  const transposed = new Float64Array(values.length);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      transposed[column * size + row] = values[row * size + column];
    }
  }
  return transposed;
}

// A Gaussian blur can be done on rows, then on columns: it is much faster.
function blur(values: Float64Array, size: number, settings: DensityGridSettings): Float64Array {
  const blurredRows = blurRows(values, size, settings);
  const blurredBoth = blurRows(transpose(blurredRows, size), size, settings);
  return transpose(blurredBoth, size);
}

/**
 * Computes a grid over the map, with the density of points in each cell.
 * Points are counted in their cell, then the counts are blurred, so that
 * each point also counts a bit in the surrounding cells.
 */
export function computeDensity(
  points: Point[],
  zoom: number,
  optSettings: Partial<DensityGridSettings> = {},
): DensityGrid {
  const settings = { ...DEFAULT_DENSITY_GRID_SETTINGS, ...optSettings };
  const { bandwidth, cellsPerBandwidth } = settings;

  const viewSide = 100 / zoom;
  const cellSide = (viewSide * bandwidth) / cellsPerBandwidth;
  const size = Math.floor(100 / cellSide) + 1;

  const counts = new Float64Array(size * size);
  const pointCells = new Map<PointId, CellId>();
  for (const { id, x, y } of points) {
    const row = Math.floor(y / cellSide);
    const column = Math.floor(x / cellSide);
    const cell = row * size + column;
    pointCells.set(id, cell);
    counts[cell]++;
  }

  return { size, cellSide, cellsPerBandwidth, density: blur(counts, size, settings), pointCells };
}
