import simplify from "simplify-js";

import type { Position, ZoneId } from "../types";
import type { BorderSide } from "./borders";
import type { Frontier } from "./frontiers";

export interface FrontierLine {
  a: ZoneId;
  b: ZoneId;
  // In map coordinates
  path: Position[];
}

// Lines move by less than this when they are simplified, in cells. It is enough to
// remove the steps of the grid.
const TOLERANCE = 0.75;

/**
 * Joins the sides of cells into lines. Each line goes through the middle of its
 * sides: it is smoother than through their corners. But it starts and ends at
 * corners, where it meets the other frontiers.
 */
function joinSides(sides: BorderSide[]): Position[][] {
  const cornerSides = new Map<string, Set<BorderSide>>();
  for (const side of sides) {
    for (const corner of [side.from, side.to]) {
      const key = corner.join(" ");
      const others = cornerSides.get(key);
      if (others) others.add(side);
      else cornerSides.set(key, new Set([side]));
    }
  }

  const left = new Set(sides);
  function follow(start: Position): Position[] {
    const path = [start];
    let corner = start;
    while (true) {
      const side = [...cornerSides.get(corner.join(" "))!].find((candidate) => left.has(candidate));
      if (!side) return [...path, corner];
      left.delete(side);
      path.push([(side.from[0] + side.to[0]) / 2, (side.from[1] + side.to[1]) / 2]);
      corner = side.from.join(" ") === corner.join(" ") ? side.to : side.from;
    }
  }

  const lines: Position[][] = [];
  // From the ends first. What is left after that are loops, which start anywhere.
  for (const { from, to } of sides) {
    for (const corner of [from, to]) {
      const candidates = cornerSides.get(corner.join(" "))!;
      if (candidates.size === 1 && left.has([...candidates][0])) lines.push(follow(corner));
    }
  }
  for (const side of sides) {
    if (left.has(side)) lines.push(follow(side.from));
  }
  return lines;
}

/**
 * Finds the lines of the frontiers, to draw them. A frontier can have several
 * lines, since its sides stop in the voids.
 */
export function traceFrontiers(frontiers: Frontier[], cellSide: number): FrontierLine[] {
  return frontiers.flatMap(({ a, b, sides }) =>
    joinSides(sides).map((line) => {
      const points = line.map(([x, y]) => ({ x, y }));
      const simplified = simplify(points, TOLERANCE, true);
      return { a, b, path: simplified.map(({ x, y }): Position => [x * cellSide, y * cellSide]) };
    }),
  );
}
