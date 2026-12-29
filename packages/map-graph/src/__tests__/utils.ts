import type { Point } from "../types";
import exampleMap from "./example_map.csv?raw";

// 25 points, on a 5 x 5 square.
export function square(name: string, x: number, y: number): Point[] {
  const points: Point[] = [];
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 5; j++) points.push({ id: `${name}-${i}-${j}`, x: x + i, y: y + j });
  }
  return points;
}

// The claim map of the example corpus as it was when the expected values
// were computed with a separate Python implementation (snapshot 1.0.0, before
// the corpus was made again). Frozen, so that those values still hold.
export function readExample(): Point[] {
  const [header, ...rows] = exampleMap.trim().split(/\r?\n/);
  const columns = header.split(",");
  return rows.map((row) => {
    const values = row.split(",");
    return {
      id: values[columns.indexOf("claim_id")],
      x: Number(values[columns.indexOf("x")]),
      y: Number(values[columns.indexOf("y")]),
    };
  });
}
