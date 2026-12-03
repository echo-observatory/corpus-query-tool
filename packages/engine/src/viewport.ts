import { z } from "zod";

/**
 * A square part of the map, in map coordinates: the whole map goes from 0 to 100
 * on both axes.
 */
export interface Viewport {
  // Center of the square
  x: number;
  y: number;
  side: number;
}

// Width of the bands just outside of the viewport, as a share of its side.
const BAND = 0.15;

// Three numbers, separated by commas and optional spaces.
const FORMAT = /^\d+(\.\d+)?( *, *\d+(\.\d+)?){2}$/;

export function parseViewport(text: string): Viewport {
  const [x, y, side] = text.split(",").map(Number);
  return { x, y, side };
}

export const viewportParam = z
  .string()
  .regex(FORMAT, 'Must be "x,y,side", such as "50,50,100"')
  // Canonical form: 1 decimal, like the positions of zones.
  .transform((text) => text.split(",").map((value) => Math.round(Number(value) * 10) / 10))
  .refine(([x, y, side]) => x <= 100 && y <= 100 && side > 0 && side <= 100, "Must be in the map, from 0 to 100")
  .transform((values) => values.join(","))
  .default("50,50,100");

export interface Position {
  x: number;
  y: number;
}

export function isInViewport(position: Position, { x, y, side }: Viewport): boolean {
  return Math.abs(position.x - x) <= side / 2 && Math.abs(position.y - y) <= side / 2;
}

/**
 * Counts the positions just outside of each side of the viewport.
 */
export function countBeyond(positions: Iterable<Position>, viewport: Viewport) {
  const half = viewport.side / 2;
  const reach = half + viewport.side * BAND;

  const beyond = { left: 0, right: 0, top: 0, bottom: 0 };
  for (const position of positions) {
    const dx = position.x - viewport.x;
    const dy = position.y - viewport.y;
    if (Math.abs(dy) <= half) {
      if (dx < -half && dx >= -reach) beyond.left++;
      if (dx > half && dx <= reach) beyond.right++;
    }
    if (Math.abs(dx) <= half) {
      if (dy < -half && dy >= -reach) beyond.bottom++;
      if (dy > half && dy <= reach) beyond.top++;
    }
  }
  return beyond;
}
