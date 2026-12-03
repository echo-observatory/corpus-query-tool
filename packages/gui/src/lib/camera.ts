import type { CameraState } from "sigma/types";

import { formatViewport, parseViewport } from "@corpus-query-tool/engine";

/**
 * Converts between the viewport param and the camera of sigma.
 *
 * The viewport is the largest square that fits in the panel. When sigma frames
 * the whole map (MAP_FRAME), its camera uses the same values as the viewport,
 * but from 0 to 1, whatever the shape of the panel.
 */

export const MAP_FRAME: { x: [number, number]; y: [number, number] } = { x: [0, 100], y: [0, 100] };

// Viewports have 1 decimal.
const MIN_SIDE = 0.1;

export const MIN_RATIO = MIN_SIDE / 100;
export const MAX_RATIO = 1;

type CameraPosition = Pick<CameraState, "x" | "y" | "ratio">;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// The camera can leave the map, viewports cannot.
export function cameraToViewport({ x, y, ratio }: CameraPosition): string {
  return formatViewport({
    x: clamp(x * 100, 0, 100),
    y: clamp(y * 100, 0, 100),
    side: clamp(ratio * 100, MIN_SIDE, 100),
  });
}

export function viewportToCamera(viewport: string): CameraPosition {
  const { x, y, side } = parseViewport(viewport);
  return { x: x / 100, y: y / 100, ratio: side / 100 };
}
