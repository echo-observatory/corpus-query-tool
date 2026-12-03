import { type Border, findBorders, forEachBorderSide } from "./borders";
import type { DensityGrid } from "./density";
import type { ZoneGrid } from "./zones";

export interface FrontiersSettings {
  // Where the density is lower, the border does not count: it is away from any
  // point. A lone point makes a density of 1 at its position
  minBorderDensity: number;
  // Zones with a shorter border only touch by a corner, in bandwidths
  minBorderLength: number;
}

const DEFAULT_FRONTIERS_SETTINGS: FrontiersSettings = {
  minBorderDensity: 1,
  minBorderLength: 1.5,
};

/**
 * Finds the frontiers: the borders that are long enough, and not in a void.
 */
export function findFrontiers(
  densityGrid: DensityGrid,
  zoneGrid: ZoneGrid,
  optSettings: Partial<FrontiersSettings> = {},
): Border[] {
  const { minBorderDensity, minBorderLength } = { ...DEFAULT_FRONTIERS_SETTINGS, ...optSettings };

  // Length of each border, in cells
  const lengths = new Map<string, number>();
  forEachBorderSide(densityGrid, zoneGrid, (a, b, density) => {
    if (density < minBorderDensity) return;
    const key = `${a} ${b}`;
    lengths.set(key, (lengths.get(key) ?? 0) + 1);
  });

  const minCells = minBorderLength * densityGrid.cellsPerBandwidth;
  return findBorders(densityGrid, zoneGrid).filter(({ a, b }) => (lengths.get(`${a} ${b}`) ?? 0) >= minCells);
}
