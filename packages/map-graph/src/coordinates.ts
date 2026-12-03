import type { Point } from "./types";

// Rounding errors can put a point just outside of the map.
function clamp(value: number): number {
  return Math.min(100, Math.max(0, value));
}

/**
 * Converts positions to map coordinates: the smallest square holding all
 * points, centered on them, goes from 0 to 100 on both axes.
 */
export function toMapCoordinates(points: Point[]): Point[] {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const { x, y } of points) {
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  // When all points are at the same position, any side works.
  const side = Math.max(maxX - minX, maxY - minY) || 1;

  return points.map(({ id, x, y }) => ({
    id,
    x: clamp(50 + ((x - centerX) / side) * 100),
    y: clamp(50 + ((y - centerY) / side) * 100),
  }));
}
