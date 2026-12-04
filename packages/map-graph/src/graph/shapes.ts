import type { Cut } from "../cut";
import type { LevelShapes, ZoneId, ZoneName } from "../types";
import { round } from "./utils";

/**
 * Gives what it takes to draw the zones of one level.
 */
export function getLevelShapes({ bandwidth, maxDensity, lines }: Cut, names: Map<ZoneId, ZoneName>): LevelShapes {
  return {
    bandwidth: round(bandwidth, 3),
    maxDensity: round(maxDensity, 2),
    frontiers: lines.map(({ a, b, path }) => ({
      zones: [names.get(a)!, names.get(b)!],
      path: path.map(([x, y]) => [round(x, 2), round(y, 2)]),
    })),
  };
}
