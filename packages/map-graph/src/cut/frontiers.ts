import { type Border, type BorderSide, findBorders, forEachBorderSide } from "./borders";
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

export interface Frontier extends Border {
  // Only those that are not in a void
  sides: BorderSide[];
}

/**
 * Finds the frontiers: the borders that are long enough, and not in a void.
 */
export function findFrontiers(
  densityGrid: DensityGrid,
  zoneGrid: ZoneGrid,
  optSettings: Partial<FrontiersSettings> = {},
): Frontier[] {
  const { minBorderDensity, minBorderLength } = { ...DEFAULT_FRONTIERS_SETTINGS, ...optSettings };

  const borderSides = new Map<string, BorderSide[]>();
  forEachBorderSide(densityGrid, zoneGrid, (a, b, density, side) => {
    if (density < minBorderDensity) return;
    const key = `${a} ${b}`;
    const sides = borderSides.get(key);
    if (sides) sides.push(side);
    else borderSides.set(key, [side]);
  });

  // Each side is as long as a cell.
  const minSides = minBorderLength * densityGrid.cellsPerBandwidth;
  return findBorders(densityGrid, zoneGrid)
    .map((border) => ({ ...border, sides: borderSides.get(`${border.a} ${border.b}`) ?? [] }))
    .filter(({ sides }) => sides.length >= minSides);
}
