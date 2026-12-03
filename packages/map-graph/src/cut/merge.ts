import type { ZoneId } from "../types";
import { type Border, findBorders } from "./borders";
import type { DensityGrid } from "./density";
import type { ZoneGrid } from "./zones";

export interface MergeSettings {
  // A zone with fewer points is always merged
  minPoints: number;
  // A zone with fewer points is merged if no clear dip separates it from one
  // of its neighbors
  minPointsWithoutDip: number;
  // From this border ratio, there is no clear dip
  noDipRatio: number;
}

const DEFAULT_MERGE_SETTINGS: MergeSettings = {
  minPoints: 5,
  minPointsWithoutDip: 10,
  noDipRatio: 0.7,
};

interface Merge {
  source: ZoneId;
  target: ZoneId;
}

function countPoints({ pointCells }: DensityGrid, { cellZones, peaks }: ZoneGrid): Map<ZoneId, number> {
  const counts = new Map<ZoneId, number>();
  for (const zone of peaks.keys()) counts.set(zone, 0);
  for (const cell of pointCells.values()) {
    const zone = cellZones[cell];
    counts.set(zone, counts.get(zone)! + 1);
  }
  return counts;
}

function shouldMerge(points: number, zoneBorders: Border[], settings: MergeSettings): boolean {
  const { minPoints, minPointsWithoutDip, noDipRatio } = settings;
  const hasNoDip = zoneBorders.some((border) => border.ratio >= noDipRatio);
  return points < (hasNoDip ? minPointsWithoutDip : minPoints);
}

// Finds the smallest zone to merge, and the neighbor to merge it into.
function findMerge(densityGrid: DensityGrid, zoneGrid: ZoneGrid, settings: MergeSettings): Merge | null {
  const counts = countPoints(densityGrid, zoneGrid);
  const borders = findBorders(densityGrid, zoneGrid);

  let merge: Merge | null = null;
  let smallest = Infinity;
  for (const [zone, points] of counts) {
    const zoneBorders = borders.filter((border) => border.a === zone || border.b === zone);
    // The zone touches no other.
    if (zoneBorders.length === 0) continue;
    if (points >= smallest || !shouldMerge(points, zoneBorders, settings)) continue;

    const densest = zoneBorders.reduce((best, border) => (border.maxDensity > best.maxDensity ? border : best));
    smallest = points;
    merge = { source: zone, target: densest.a === zone ? densest.b : densest.a };
  }
  return merge;
}

function applyMerge({ cellZones, peaks }: ZoneGrid, { source, target }: Merge): ZoneGrid {
  const mergedPeaks = new Map(peaks);
  mergedPeaks.set(target, Math.max(peaks.get(target)!, peaks.get(source)!));
  mergedPeaks.delete(source);
  return {
    cellZones: cellZones.map((zone) => (zone === source ? target : zone)),
    peaks: mergedPeaks,
  };
}

/**
 * Some zones have too few points to be worth describing. Each one is merged
 * into the neighbor with the densest border.
 *
 * Merges zones one by one, the smallest first, until none is too small:
 * each merge changes the borders and the number of points.
 */
export function mergeSmallZones(
  densityGrid: DensityGrid,
  zoneGrid: ZoneGrid,
  optSettings: Partial<MergeSettings> = {},
): ZoneGrid {
  const settings = { ...DEFAULT_MERGE_SETTINGS, ...optSettings };

  let merged = zoneGrid;
  let merge = findMerge(densityGrid, merged, settings);
  while (merge) {
    merged = applyMerge(merged, merge);
    merge = findMerge(densityGrid, merged, settings);
  }
  return merged;
}
